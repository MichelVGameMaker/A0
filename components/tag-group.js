(() => {
    const A = (window.App = window.App || {});

    class TagGroup {
        /**
         * @param {HTMLElement} container
         * @param {{ mode?: 'mono'|'multi', columns?: number, allowEmpty?: boolean, items?: Iterable<string|{value: string, label?: string, ariaLabel?: string}>, onChange?: (values: string[]) => void }} [options]
         */
        constructor(container, options = {}) {
            if (!container) {
                throw new Error('TagGroup requires a valid container element');
            }
            this.container = container;
            this.allowEmpty = options.allowEmpty === true;
            this.mode = options.mode === 'mono' ? 'mono' : 'multi';
            this.columns = Math.max(1, Number.parseInt(options.columns ?? 1, 10) || 1);
            this.onChange = typeof options.onChange === 'function' ? options.onChange : null;
            this.items = [];
            this.itemDetails = new Map();
            this.tagElements = new Map();
            this.selection = new Set();

            this.handleClick = this.handleClick.bind(this);
            this.container.addEventListener('click', this.handleClick);
            this.container.classList.add('tags');
            this.container.dataset.tagMode = this.mode;
            this.setColumns(this.columns);

            if (options.items) {
                this.setItems(options.items);
            }
        }

        /**
         * Définit les éléments du groupe.
         * @param {Iterable<string|{value: string, label?: string, ariaLabel?: string}>} items
         */
        setItems(items) {
            this.itemDetails.clear();
            this.items = Array.from(items || []).map((item) => {
                const detail = item && typeof item === 'object' && 'value' in item ? item : { value: item };
                const key = String(detail.value);
                this.itemDetails.set(key, detail);
                return key;
            });
            this.render();
        }

        /**
         * Met à jour le nombre de colonnes.
         * @param {number} columns
         */
        setColumns(columns) {
            const value = Math.max(1, Number.parseInt(columns, 10) || 1);
            this.columns = value;
            this.container.style.setProperty('--tag-columns', String(value));
        }

        /**
         * Sélectionne les valeurs données.
         * @param {string|string[]|null|undefined} values
         */
        setSelection(values) {
            this.selection.clear();
            if (values == null) {
                this.ensureMonoSelection();
                this.updateSelectionState();
                return;
            }
            const arr = Array.isArray(values) ? values : [values];
            arr.forEach((value) => {
                const key = String(value);
                if (this.items.includes(key)) {
                    this.selection.add(key);
                }
            });
            if (this.mode === 'mono' && this.selection.size > 1) {
                const first = this.selection.values().next().value;
                this.selection.clear();
                if (first != null) {
                    this.selection.add(first);
                }
            }
            this.ensureMonoSelection();
            this.updateSelectionState();
        }

        clearSelection() {
            this.selection.clear();
            this.ensureMonoSelection();
            this.updateSelectionState();
        }

        /**
         * Retourne la sélection courante.
         * @returns {string[]}
         */
        getSelection() {
            return Array.from(this.selection);
        }

        render() {
            const validItems = new Set(this.items);
            this.selection.forEach((value) => {
                if (!validItems.has(value)) {
                    this.selection.delete(value);
                }
            });
            this.ensureMonoSelection();
            this.container.innerHTML = '';
            this.container.dataset.tagMode = this.mode;
            this.container.style.setProperty('--tag-columns', String(this.columns));
            this.tagElements.clear();
            this.items.forEach((value) => {
                const key = String(value);
                const tag = document.createElement('button');
                tag.type = 'button';
                tag.className = 'tag';
                const detail = this.itemDetails.get(key);
                const label = String(detail?.label ?? key);
                if (detail?.icon) tag.append(window.A0Icons.icon(detail.icon,20));
                else tag.textContent = label;
                tag.title = label;
                if (detail?.ariaLabel != null) {
                    tag.setAttribute('aria-label', String(detail.ariaLabel));
                }
                tag.dataset.value = key;
                tag.setAttribute('aria-pressed', this.selection.has(key) ? 'true' : 'false');
                this.container.appendChild(tag);
                this.tagElements.set(key, tag);
            });
            this.updateSelectionState();
        }

        handleClick(event) {
            const target = event.target instanceof Element ? event.target : null;
            if (!target) {
                return;
            }
            const tag = target.closest('.tag');
            if (!tag || !this.container.contains(tag)) {
                return;
            }
            const value = tag.dataset.value;
            if (!value) {
                return;
            }
            // An action may defer selection until a dialog confirms, even on a repeated tap.
            const action = this.itemDetails.get(value)?.action;
            if (action) return action();
            if (this.mode === 'mono') {
                if (this.selection.has(value)) {
                    return;
                }
                this.selection.clear();
                this.selection.add(value);
            } else if (this.selection.has(value)) {
                this.selection.delete(value);
            } else {
                this.selection.add(value);
            }
            this.updateSelectionState();
            if (this.onChange) {
                this.onChange(this.getSelection());
            }
        }

        updateSelectionState() {
            this.tagElements.forEach((element, value) => {
                const isSelected = this.selection.has(value);
                element.classList.toggle('selected', isSelected);
                element.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
            });
        }

        ensureMonoSelection() {
            if (this.allowEmpty || this.mode !== 'mono') {
                return;
            }
            if (this.selection.size === 0 && this.items.length > 0) {
                const first = this.items[0];
                if (first != null) {
                    this.selection.add(String(first));
                }
            }
        }
    }

    // Les deux valeurs sont explicites, la validation reste celle de la modale.
    TagGroup.binary = (root, off, on) => new TagGroup(root, {
        mode: 'mono', columns: 2,
        items: [{value:'off', label:off}, {value:'on', label:on}]
    });

    TagGroup.symmetry = root => TagGroup.binary(root, 'Symétrique', 'Dissymétrique');

    // Six fixed columns keep the final five scores the same width.
    TagGroup.rating = (root, value, onChange) => {
        root.classList.add('rating-scale');
        const group = new TagGroup(root, {
            mode:'mono', columns:6, allowEmpty:true,
            items:Array.from({length:11}, (_,i)=>String(i)),
            onChange:([v])=>onChange(Number(v))
        });
        group.setSelection(value);
        return group;
    };

    A.TagGroup = TagGroup;
})();
