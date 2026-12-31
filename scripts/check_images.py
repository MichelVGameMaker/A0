"""Parcours image et sauvegarde sur une origine isolée."""
import base64
import os
import zipfile
from playwright.sync_api import sync_playwright, expect
from check_mobile import local_only, ROOT

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("A0_CHROMIUM"))
    p = browser.new_page(viewport=dict(width=375, height=812), has_touch=True,
                         service_workers="block", reduced_motion="reduce")
    p.route("**/*", local_only)
    p.goto("https://a0.invalid/")
    expect(p.locator("#screenSessions .day-cell.selected").first).to_be_visible()
    p.set_default_timeout(5000)
    p.on("dialog", lambda d: (print(d.message), d.dismiss()))
    p.on("pageerror", lambda e: print(e))
    p.evaluate("App.openExerciseEdit()")
    p.fill("#exName", "Test image")
    p.evaluate("exTargetMuscle.value = exTargetMuscle.options[1].value")
    p.locator("#exEquip button").first.tap()
    p.tap("#imageChange")
    expect(p.locator("#imageRestore")).to_be_hidden()
    png = base64.b64decode(p.evaluate("""() => {
        const c = document.createElement('canvas');
        c.width = 1200; c.height = 600;
        return c.toDataURL().split(',')[1];
    }"""))
    p.set_input_files("#imageFile", dict(name="test.png", mimeType="image/png", buffer=png))
    p.wait_for_function("imageDraft.naturalWidth === 800 && imageDraft.naturalHeight === 400")
    p.tap("#dlgImage .major")
    p.tap("#exEditOk")
    p.wait_for_function("async () => (await db.getAll('exercise_images')).length === 1")
    assert p.evaluate("(async()=> (await db.getAll('exercise_images'))[0].blob.type)()") == "image/webp"
    p.reload()
    expect(p.locator("#screenSessions .day-cell.selected").first).to_be_visible()
    p.evaluate("""async () => {
        window.testId = (await db.getAll('exercise_images'))[0].id;
        await App.openExerciseEdit({currentId:testId});
    }""")
    p.wait_for_function("imagePreview.naturalWidth === 800")
    p.context.set_offline(True)
    p.evaluate("App.openExerciseRead({currentId:testId})")
    p.wait_for_function("execReadExecContent.querySelector('img')?.naturalWidth === 800")
    p.context.set_offline(False)
    p.evaluate("App.openExerciseEdit({currentId:testId})")
    p.tap("#imageChange")
    p.fill("#imageUrl", "https://blocked.invalid/test")
    p.tap("#imageDownload")
    expect(p.locator("#imageStatus")).to_contain_text("photothèque")
    p.tap("#imageRemove")
    p.tap("#dlgImage .minor[data-action=cancel]")
    assert p.evaluate("imagePreview.naturalWidth === 800")
    gif = (ROOT / "data/media/01qpYSe.gif").read_bytes()
    p.route("https://a0.invalid/example.gif", lambda r: r.fulfill(body=gif, content_type="image/gif"))
    p.tap("#imageChange")
    p.fill("#imageUrl", "https://a0.invalid/example.gif")
    p.tap("#imageDownload")
    expect(p.locator("#imageUrl")).to_have_value("")
    p.tap("#dlgImage .major")
    p.tap("#exEditOk")
    p.wait_for_function("async () => (await db.get('exercise_images', testId)).blob.type === 'image/gif'")
    p.evaluate("App.openAdmin()")
    p.tap("#btnDataExportExercises")
    with p.expect_download() as downloaded:
        p.tap("#dlgConfirm .major")
    path = downloaded.value.path()
    with zipfile.ZipFile(path) as z:
        assert z.read("images/0.gif") == gif
    p.evaluate("db.del('exercises',testId)")
    assert not p.evaluate("db.count('exercise_images')")
    def upload(name, data):
        p.set_input_files("#inputDataImportExercises", dict(name=name, mimeType="application/octet-stream", buffer=data))
    upload("test.zip", path.read_bytes())
    p.tap("#dlgConfirm .danger")
    expect(p.locator("#dlgConfirmTitle")).to_have_text("Import terminé")
    p.tap("#dlgConfirm .major")
    assert p.evaluate("(async()=> (await db.get('exercise_images',testId)).blob.size)()") == len(gif)
    upload("bad.zip", path.read_bytes().replace(gif, b'x' * len(gif)))
    expect(p.locator("#dlgConfirm")).to_contain_text("endommagée")
    p.tap("#dlgConfirm [data-action=confirm]")
    assert p.evaluate("db.count('exercise_images')") == 1
    old = p.evaluate("""async () => {
        const library = await db.readExerciseLibrary();
        library.exercises_user[0].image = null;
        return JSON.stringify(A0DataExchange.libraryPayload(library));
    }""")
    upload("old.json", old.encode())
    p.tap("#dlgConfirm .danger")
    expect(p.locator("#dlgConfirmTitle")).to_have_text("Import terminé")
    assert not p.evaluate("db.count('exercise_images')")
    p.tap("#dlgConfirm .major")
    p.evaluate("""async () => {
        const ex = await db.get('exercises', testId);
        await db.put('exercises', {...ex, id:'nativeTest', origin:'native', image:'icons/placeholder-64.png'});
        await db.putExercise({...ex, id:'nativeTest', origin:'modified', name:'Modifié',
            image:'a0-image:nativeTest'}, await (await fetch('icons/placeholder-64.png')).blob());
        await App.openExerciseEdit({currentId:'nativeTest'});
    }""")
    p.tap("#imageChange")
    p.tap("#imageRestore")
    p.tap("#dlgImage .major")
    p.tap("#exEditOk")
    p.wait_for_function("async () => !(await db.count('exercise_images'))")
    native = p.evaluate("db.get('exercises','nativeTest')")
    assert native['image'] == 'icons/placeholder-64.png' and native['name'] == 'Modifié'
    browser.close()
    print("Images et sauvegardes OK")
