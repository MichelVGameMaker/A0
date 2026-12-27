(() => {
    const A = (window.App = window.App || {});
    const components = (A.components = A.components || {});

    const CLASS_CARD = 'list-card';
    const CLASS_ROW = 'list-card__row';
    const CLASS_START = 'list-card__start';
    const CLASS_BODY = 'list-card__body';
    const CLASS_END = 'list-card__end';
    const CLASS_HANDLE = 'list-card__handle';
    const CLASS_ICON = 'list-card__icon';

    function applyClassList(element, classes) {
        if (!element || !classes) {
            return;
        }
        if (Array.isArray(classes)) {
            classes.filter(Boolean).forEach((className) => element.classList.add(className));
            return;
        }
        if (typeof classes === 'string' && classes.trim()) {
            element.classList.add(...classes.trim().split(/\s+/));
        }
    }

    function createStructure(options = {}) {
        const {
            clickable = false,
            cardClass,
            rowClass,
            startClass,
            bodyClass,
            endClass,
            role,
            labelledBy,
            describedBy
        } = options;

        const card = document.createElement('article');
        card.className = 'exercise-card ' + CLASS_CARD;
        if (clickable) {
            card.classList.add('clickable');
        }
        applyClassList(card, cardClass);
        if (role) {
            card.setAttribute('role', role);
        }
        if (labelledBy) {
            card.setAttribute('aria-labelledby', labelledBy);
        }
        if (describedBy) {
            card.setAttribute('aria-describedby', describedBy);
        }

        const row = document.createElement('div');
        row.className = 'exercise-card-row ' + CLASS_ROW;
        applyClassList(row, rowClass);

        const start = document.createElement('div');
        start.className = 'exercise-card-left ' + CLASS_START;
        applyClassList(start, startClass);

        const body = document.createElement('div');
        body.className = 'exercise-card-text ' + CLASS_BODY;
        applyClassList(body, bodyClass);
        start.appendChild(body);

        const end = document.createElement('div');
        end.className = 'exercise-card-right ' + CLASS_END;
        applyClassList(end, endClass);

        row.append(start, end);
        card.appendChild(row);

        return { card, row, start, body, end };
    }

    function createHandle(options = {}) {
        const { interactive = false, ariaLabel, className } = options;
        const element = document.createElement(interactive ? 'button' : 'div');
        element.className = CLASS_HANDLE;
        applyClassList(element, className);
        if (interactive) {
            element.type = 'button';
            if (ariaLabel) {
                element.setAttribute('aria-label', ariaLabel);
            }
        } else {
            element.setAttribute('aria-hidden', 'true');
        }

        element.append(A0Icons.icon('GripVertical'));
        return element;
    }

    function createIcon(symbol, options = {}) {
        const { ariaHidden = true, className } = options;
        const icon = document.createElement('span');
        icon.className = CLASS_ICON;
        applyClassList(icon, className);
        if (ariaHidden) {
            icon.setAttribute('aria-hidden', 'true');
        }
        icon.append(A0Icons.symbol(symbol));
        return icon;
    }

    // Measure only missed taps. A tie goes to the first row/column in DOM order.
    function nearestBox(elements, point, start, end) {
        let best = null;
        let distance = Infinity;
        for (const element of elements) {
            const rect = element.getBoundingClientRect();
            if (!rect.width || !rect.height) continue;
            const delta = Math.max(rect[start] - point, point - rect[end], 0);
            if (delta < distance) {
                best = element;
                distance = delta;
                if (!delta) break;
            }
        }
        return best;
    }

    function bindSetAreaFallback(wrapper) {
        wrapper.onclick = (event) => {
            if (event.defaultPrevented || event.target.closest(
                'button, a, input, textarea, select, [role="button"], .exec-meta-cell'
            )) return;
            const selector = '.session-card-sets-row, .exec-set-row, .routine-set-row';
            let row = event.target.closest(selector);
            if (!row) {
                // Exclude the summary, add button and space outside the series.
                if (event.target !== wrapper) return;
                const rows = wrapper.querySelectorAll(selector);
                const edge = parseFloat(getComputedStyle(wrapper).paddingTop) || 0;
                if (!rows.length || event.clientY < rows[0].getBoundingClientRect().top - edge ||
                    event.clientY > rows[rows.length - 1].getBoundingClientRect().bottom + edge) return;
                row = nearestBox(rows, event.clientY, 'top', 'bottom');
            }
            if (!row) return;
            const cell = nearestBox(row.querySelectorAll(
                '.session-card-set-cell, .set-edit-input, .exec-meta-cell'
            ), event.clientX, 'left', 'right');
            if (!cell) return;
            // Keep the existing repetitions shortcut for a card's read-only goal.
            const target = cell.matches('.session-card-set-cell:not([data-field])')
                ? row.querySelector('[data-field="reps"]') : cell;
            if (!target || target.disabled) return;
            event.stopPropagation();
            target.click();
        };
    }

    // Both persistent editors are present before this script loads.
    document.querySelectorAll('#execSets, #routineMoveSets').forEach(bindSetAreaFallback);

    // Capitalisation d'affichage uniquement, y compris après un chiffre ou une parenthèse.
    function exerciseTitle(value) {
        return String(value ?? '').replace(/\p{L}/u, letter => letter.toLocaleUpperCase('fr-FR'));
    }

    function link(content, action) {
        const { card, body, end } = createStructure({
            clickable:true, role:'button', startClass:'list-card__start--solo', cardClass:'analysis-link'
        });
        body.append(content);
        end.append(A0Icons.icon('ChevronRight'));
        card.tabIndex = 0;
        card.onclick = action;
        card.onkeydown = event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                card.click();
            }
        };
        return card;
    }

    components.listCard = {
        link,
        exerciseTitle,
        bindSetAreaFallback,
        createStructure,
        createHandle,
        createIcon
    };
})();
