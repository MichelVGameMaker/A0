"""Ouverture, import et navigation sur des séances fictives, en heure de Paris."""
from check_mobile import local_only, sync_playwright, expect, os

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("A0_CHROMIUM"))
    page = browser.new_page(timezone_id="Europe/Paris", service_workers="block")
    page.route("**/*", local_only)
    page.goto("https://a0.invalid/style.css")
    page.evaluate("""() => new Promise((resolve,reject) => {
        const req = indexedDB.open('A0-db',3);
        req.onupgradeneeded = () => {
            const store = req.result.createObjectStore('sessions',{keyPath:'id'});
            for (const [id,date,prefix] of [
                ['20250308','2025-03-08T23:00:00.000Z','20250309'],
                ['20250630','2025-06-30T22:00:00.000Z','20250630'],
                ['20261229','2026-12-29T23:00:00.000Z','20261229']
            ]) store.add({id,date,exercises:[{id:prefix+'_test',date,exercise_id:'x',
                exercise_name:'test',sort:1,sets:[{id:id+'_test_001',pos:1,done:true,
                date:'2026-12-30T07:06:22.251Z',reps:8,weight:10}]}]});
        };
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {req.result.close(); resolve()};
    })""")
    page.goto("https://a0.invalid/")
    page.wait_for_function("document.querySelector('#todayLabel').textContent !== '—'")
    # Le passage de la base v3 à v4 conserve les anciennes dates.
    assert page.evaluate("""async () => {
        const rows = await db.getAll('sessions');
        return rows.map(r=>r.id).join() === '20250308,20250630,20261229' &&
            rows[0].date === '2025-03-08T23:00:00.000Z' &&
            rows[0].exercises[0].id === '20250309_test';
    }""")
    page.evaluate("async () => db.replaceSessions(await db.getAll('sessions'), () => {})")
    assert page.evaluate("async () => (await db.getAll('sessions')).map(r=>r.id).join()") == '20250308,20250630,20261229'
    page.evaluate("""async () => {
        const rows = ['2025-03-09','2025-07-01','2026-12-30'].map(key => {
            const day = App.parseSessionDate(key);
            const id = App.sessionId(day), date = App.sessionISO(day);
            return {id,date,fatigue:key==='2025-03-09'?6:null,exercises:[{instructions_routine_exercice:'Test consigne',id:id+'_test',date,exercise_id:'x',
                exercise_name:'test',sort:1,sets:[{id:id+'_test_001',pos:1,done:true,
                date:'2026-12-30T07:06:22.251Z',reps:8,weight:10}]}]};
        });
        await db.replaceSessions(rows, () => {}, {canonical:true});
    }""")
    page.reload()
    page.wait_for_function("document.querySelector('#todayLabel').textContent !== '—'")
    assert page.evaluate("""async () => {
        const rows = await db.getAll('sessions');
        return rows.map(r=>r.id).join() === '20250309,20250701,20261230' &&
            rows.every(r=> {
                const e=r.exercises[0], s=e.sets[0];
                return App.sessionId(new Date(r.date))===r.id && e.date===r.date &&
                    e.id===r.id+'_test' && s.id===r.id+'_test_001' &&
                    s.date==='2026-12-30T07:06:22.251Z';
            });
    }""")
    page.evaluate("""async () => {
        App.activeDate=new Date(2025,6,1);
        App.currentAnchor=App.startOfWeek(App.activeDate);
        await App.renderWeek(); await App.renderSession();
    }""")
    page.click("#btnSessionPrev")
    expect(page.locator("#todayLabel")).to_have_text("9 mars 25")
    expect(page.locator("#sessionFatigueButton")).to_have_text("6")
    page.click("#sessionList .exercise-card-menu-button")
    expect(page.locator("#execRoutineInstructions")).to_have_text("Test consigne")
    expect(page.locator("#dlgExecDetails")).to_be_visible()
    page.click("#execDetailsCancel")
    expect(page.locator("#dlgExecMoveEditor")).not_to_contain_text("Commenter")
    page.evaluate("App.openExecEdit({currentId:'20250309_test'})")
    expect(page.locator("#execEditDateTab")).to_contain_text("9 mars")
    page.click("#btnExecDetails")
    for field, label in [("execStopReason","Motif d’arrêt"), ("execTrainingType","Type d’exercice")]:
        expect(page.locator("#" + field + "Button")).to_have_text(label)
        page.click("#" + field + "Button")
        expect(page.locator("#dlgExecDetails dialog:modal button").first).to_have_text(label)
        page.keyboard.press("Escape")
    symmetry = page.locator("#execAsymmetric")
    expect(symmetry.locator(".selected")).to_have_text("Symétrique")
    symmetry.get_by_text("Dissymétrique", exact=True).click()
    expect(symmetry.locator(".selected")).to_have_text("Dissymétrique")
    page.click("#execDetailsCancel")
    page.evaluate("App.openExecEdit({currentId:'20250309_test'})")
    page.click("#btnExecDetails")
    expect(symmetry.locator(".selected")).to_have_text("Symétrique")
    symmetry.get_by_text("Dissymétrique", exact=True).click()
    page.click("#execDetailsClose")
    expect(page.locator("#dlgExecDetails")).not_to_be_visible()
    assert page.evaluate("async () => (await db.getSession('20250309')).exercises[0].is_asymmetric === true")
    page.evaluate("App.openExecHistoryForDate('2025-03-09')")
    first = page.locator('#execEditTabHistory .exercise-history-session').first
    expect(first).to_have_attribute('aria-current', 'true')
    expect(first).to_have_attribute('data-session-date', '2025-03-09')
    expect(first.locator('.analysis-facts > span')).to_have_count(6)
    expect(first.locator('.analysis-facts > span').first).to_contain_text('Séries')
    first.click()
    expect(page.locator("#execEditDateTab")).to_contain_text("9 mars")
    browser.close()
