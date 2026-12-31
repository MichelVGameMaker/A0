"""Parcours Réglages, sans réseau ni effacement."""
import json
import os
from check_mobile import local_only, sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("A0_CHROMIUM"))
    page = browser.new_page(viewport={"width": 375, "height": 740}, has_touch=True, service_workers="block")
    page.route("**/*", local_only)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(7000)
    page.goto("https://a0.invalid/")
    tap = page.tap
    tap("#btnSessionSettings")
    tap("#btnSettingsApplication")
    version = page.locator("#screenApplication main > .bloque > :first-child #appVersion")
    expect(version).to_be_visible()
    assert version.inner_text().startswith("v") and version.inner_text()[1:].isdigit()
    assert version.bounding_box()["y"] < page.locator("#btnSettingsUpdate").bounding_box()["y"]
    def check_center():
        assert page.locator("#dlgConfirm .confirm-illustration").evaluate("""svg => {
            const bounds = svg.getBoundingClientRect();
            const above = bounds.top - svg.previousElementSibling.getBoundingClientRect().bottom;
            const below = svg.parentElement.getBoundingClientRect().bottom - bounds.bottom;
            return Math.abs(above - below) <= 2;
        }""")
    tap("#btnSettingsUpdate")
    expect(page.locator("#dlgConfirm .confirm-illustration")).to_be_visible()
    expect(page.locator("#dlgConfirm .confirm-illustration")).to_have_css("stroke-width", "9px")
    assert page.locator("#dlgConfirm .confirm-illustration").evaluate(
        "svg => Math.abs(svg.clientWidth * 2 - svg.previousElementSibling.offsetWidth) <= 1 && svg.clientHeight <= 162")
    check_center()
    tap("#dlgConfirm [data-action=cancel]")
    expect(page.locator("#dlgConfirm")).not_to_be_visible()
    tap("#btnSettingsReset")
    expect(page.locator("#dlgConfirmTitle")).to_have_text("Reset")
    check_center()
    tap("#dlgConfirm [data-action=confirm]")
    expect(page.locator("#dlgConfirmTitle")).to_have_text("Dernière confirmation")
    check_center()
    tap("#dlgConfirm [data-action=cancel]")
    expect(page.locator("#dlgConfirm")).not_to_be_visible()
    tap("#btnSettingsAdmin")
    expect(page.locator("#screenAdmin #btnDataImportFitHero")).to_be_visible()
    tap("#btnDataFitHeroMapping")
    tap("#btnFitHeroMappingBack")
    expect(page.locator("#screenAdmin")).to_be_visible()
    page.evaluate("App.openPreferences()")
    for action in ['cancel','confirm']:
        tap("#btnPreferencesThreshold")
        tap("#statsThreshold button.metric-control-button")
        page.locator('#statsThreshold dialog').get_by_text('8,5', exact=True).tap()
        tap("#dlgThreshold [data-action="+action+"]")
        expect(page.locator("#dlgThreshold")).not_to_be_visible()
        assert page.evaluate("App.getMinTrackedRpe()") == (7 if action=='cancel' else 8.5)
    tap("#btnPreferencesVibration")
    tap("#dlgVibration [data-action=cancel]")
    page.evaluate("App.openData()")
    expect(page.locator("#screenData [id^=btnAdmin]")).to_have_count(4)
    tap("#btnDataSync")
    expect(page.locator("#syncKey")).to_be_visible()
    tap("#a0Sync [data-action=cancel]")
    for name in ['Plans','Routines']:
        with page.expect_file_chooser():
            tap("#btnAdminImport"+name)
    plan = dict(id="test-plan", name="Test", days={"1": "test-routine"},
                length=7, startDay=1, startDate="2026-12-30")
    routine = dict(id="test-routine", name="Démo", moves=[])
    def load_plan(routines, message):
        payload = dict(format="a0-plans", plans=[plan], routines=routines)
        page.set_input_files("#inputAdminImportPlans", dict(name="plans.json",
                             mimeType="application/json", buffer=json.dumps(payload).encode()))
        expect(page.locator("#dlgConfirm")).to_contain_text(message)
        expect(page.locator("#dlgConfirm .confirm-illustration")).to_have_count(0)
        tap("#dlgConfirm [data-action=confirm]")
        expect(page.locator("#dlgConfirm")).not_to_be_visible()

    load_plan([], "Routine manquante")
    load_plan([routine], "1 routine(s)")
    load_plan([routine], "0 routine(s)")
    load_plan([{**routine, "location": "gym"}], "1 routine(s)")
    assert page.evaluate("""async () => {
        const plans = (await db.getAll('plans')).filter(p=>p.name.startsWith('Test'));
        const original = await db.get('routines','test-routine');
        const copies = plans.filter(p=>p.days['1'] !== original.id);
        return plans.length===3 && copies.length===1 && !original.location &&
            (await db.get('routines',copies[0].days['1'])).location==='gym';
    }""")
    assert not errors, errors
    browser.close()
