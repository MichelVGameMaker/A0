// One local attachment per exercise. Native paths and legacy URLs stay unchanged.
(() => {
    const A = window.App;
    const prefix = 'a0-image:';
    const local = value => typeof value === 'string' && value.startsWith(prefix);
    const placeholder = 'icons/placeholder-64.png';
    const maxImage = 15 * 1024 ** 2;
    const maxArchive = 100 * 1024 ** 2;
    const byId = id => document.getElementById(id);
    const requests = new WeakMap();
    let original, selection;

    async function show(img, source) {
        const token = {};
        requests.set(img, token);
        if (!local(source) && !(source instanceof Blob)) {
            img.src = source || placeholder;
            return;
        }
        img.src = placeholder;
        try {
            const blob = source instanceof Blob ? source : (await db.get('exercise_images', source.slice(prefix.length))).blob;
            if (requests.get(img) !== token) return;
            const url = URL.createObjectURL(blob);
            img.src = url;
            try { await img.decode(); }
            finally { URL.revokeObjectURL(url); }
        } catch {
            if (requests.get(img) === token) img.src = placeholder;
        }
    }

    async function prepare(file, restoring = false) {
        if (!file.size || file.size > maxImage) throw new Error('Choisissez une image de 15 Mo maximum.');
        const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
        const head = String.fromCharCode(...bytes);
        const gif = /^GIF8[79]a/.test(head);
        const webp = head.startsWith('RIFF') && head.endsWith('WEBP');
        const jpeg = bytes[0] === 255 && bytes[1] === 216;
        if (!gif && !webp && !jpeg && (restoring || !(head.startsWith('\x89PNG') || head.slice(4,8) === 'ftyp' || head.startsWith('BM')))) {
            throw new Error('Format d’image non pris en charge.');
        }
        const img = new Image();
        const url = URL.createObjectURL(file);
        try {
            img.src = url;
            await img.decode();
            if (gif) return file.slice(0, file.size, 'image/gif');
            const extent = Math.max(img.naturalWidth, img.naturalHeight);
            if (restoring) {
                if (extent > 800) throw new Error('Dimensions invalides.');
                return file.slice(0, file.size, webp ? 'image/webp' : 'image/jpeg');
            }
            const ratio = Math.min(1, 800 / extent);
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
            canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const encode = type => new Promise(resolve => canvas.toBlob(resolve, type, 0.85));
            let blob = await encode('image/webp');
            if (blob?.type !== 'image/webp') {
                ctx.globalCompositeOperation = 'destination-over';
                ctx.fillStyle = 'white';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                blob = await encode('image/jpeg');
            }
            if (!blob) throw new Error('Conversion impossible.');
            return blob;
        } finally { URL.revokeObjectURL(url); }
    }

    async function download(address, signal) {
        const url = new URL(address);
        if (url.protocol !== 'https:') throw new Error('Adresse HTTPS requise.');
        const response = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
        if (!response.ok || Number(response.headers.get('content-length')) > maxImage) throw new Error();
        const reader = response.body.getReader();
        const chunks = [];
        let size = 0;
        while (true) {
            const { done, value } = await reader.read();
            if (done) return new Blob(chunks);
            size += value.length;
            if (size > maxImage) {
                await reader.cancel();
                throw new Error();
            }
            chunks.push(value);
        }
    }

    function reset(exercise = {}) {
        original = exercise;
        selection = exercise.image || null;
        show(byId('imagePreview'), selection);
    }

    async function save(exercise) {
        const blob = selection instanceof Blob;
        exercise.image = blob ? prefix + exercise.id : selection;
        await db.putExercise(exercise, blob ? selection : local(selection) ? undefined : null);
    }

    document.addEventListener('DOMContentLoaded', () => {
        const dialog = byId('dlgImage');
        const address = byId('imageUrl');
        const status = byId('imageStatus');
        const confirm = dialog.querySelector('[data-action="confirm"]');
        const restore = byId('imageRestore');
        const remove = byId('imageRemove');
        let draft, nativeImage, pending;

        function stop() {
            pending?.abort();
            pending = null;
            confirm.disabled = false;
        }
        function preview(value) {
            stop();
            draft = value;
            address.value = '';
            A.updateValueState?.(address);
            status.textContent = value ? '' : 'Aucune image';
            remove.disabled = !value;
            byId('imageRestoreRow').hidden = !nativeImage || nativeImage === value;
            show(byId('imageDraft'), value);
        }
        async function load(file) {
            stop();
            const task = pending = new AbortController();
            const timeout = setTimeout(() => task.abort(), 25000);
            confirm.disabled = true;
            status.textContent = 'Chargement…';
            try {
                const image = await prepare(file || await download(address.value.trim(), task.signal));
                if (pending === task) preview(image);
            } catch (error) {
                if (pending !== task) return;
                stop();
                status.textContent = file ? 'Image illisible ou trop volumineuse (15 Mo maximum).'
                    : 'Téléchargement impossible. Vérifiez le lien HTTPS direct ou enregistrez l’image dans la photothèque.';
            } finally { clearTimeout(timeout); }
        }
        const modal = A.components.modalDialog.bind(dialog, {
            onClose: () => { stop(); draft = null; byId('imageDraft').removeAttribute('src'); },
            onConfirm() {
                if (pending || address.value.trim()) {
                    status.textContent = 'Téléchargez l’image ou effacez le lien.';
                    return false;
                }
                selection = draft;
                show(byId('imagePreview'), selection);
            }
        });
        byId('imageChange').onclick = async () => {
            nativeImage = original.id ? (await db.get('exercises_native', original.id))?.image : null;
            preview(selection);
            modal.open();
        };
        for (const [button, input] of [['imageLibrary', 'imageFile'], ['imageCamera', 'imageCapture']]) {
            const picker = byId(input);
            byId(button).onclick = () => picker.click();
            picker.onchange = () => {
                if (picker.files[0]) load(picker.files[0]);
                picker.value = '';
            };
        }
        address.oninput = () => { stop(); status.textContent = ''; };
        byId('imageDownload').onclick = () => load();
        remove.onclick = () => preview(null);
        restore.onclick = () => preview(nativeImage);
        A.watchValueState?.([address]);
    });

    function validate(data, images) {
        const ids = new Set(images.map(row => row.id));
        if (ids.size !== images.length) throw new Error('Images en double.');
        for (const store of A0DataExchange.stores) {
            for (const { id, image } of data[store]) {
                if (local(image) && (image !== prefix + id || !ids.delete(id))) {
                    throw new Error('Image manquante pour ' + id);
                }
            }
        }
        if (ids.size) throw new Error('Image sans exercice.');
    }

    async function digest(bytes) {
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
        return Array.from(hash, n => n.toString(16).padStart(2, '0')).join('');
    }

    async function archive(payload, images) {
        validate(payload.stores, images);
        const entries = {};
        const manifest = [];
        let total = 0;
        for (const { id, blob } of images) {
            total += blob.size;
            if (total > maxArchive) throw new Error('Archive supérieure à 100 Mo.');
            const path = 'images/' + manifest.length + '.' + blob.type.split('/')[1];
            const bytes = entries[path] = new Uint8Array(await blob.arrayBuffer());
            manifest.push({ id, path, sha256: await digest(bytes) });
        }
        entries['exercises.json'] = fflate.strToU8(JSON.stringify({ ...payload, images: manifest }));
        const zip = fflate.zipSync(entries, { level: 0 });
        if (zip.length > maxArchive) throw new Error('Archive supérieure à 100 Mo.');
        return new Blob([zip], { type: 'application/zip' });
    }

    async function unpack(file) {
        if (file.size > maxArchive) throw new Error('Archive supérieure à 100 Mo.');
        // A0 writes STORE only. Reject compressed or duplicate entries before extraction.
        const seen = new Set();
        let size = 0;
        const entries = fflate.unzipSync(new Uint8Array(await file.arrayBuffer()), {
            filter(entry) {
                size += entry.size;
                if (entry.compression || entry.size !== entry.originalSize || size > file.size ||
                    seen.has(entry.name) || !/^(exercises\.json|images\/\d+\.(gif|webp|jpeg))$/.test(entry.name)) {
                    throw new Error('Archive A0 invalide.');
                }
                seen.add(entry.name);
                return true;
            }
        });
        const payload = JSON.parse(fflate.strFromU8(entries['exercises.json']));
        if (!Array.isArray(payload.images) || payload.images.length !== seen.size - 1) throw new Error('Archive incomplète.');
        const images = [];
        for (const { id, path, sha256 } of payload.images) {
            if (!seen.delete(path) || await digest(entries[path]) !== sha256) throw new Error('Image endommagée.');
            images.push({ id, blob: await prepare(new Blob([entries[path]]), true) });
        }
        return { payload, images };
    }

    A.exerciseImages = { reset, save, show, archive, unpack, validate };
})();
