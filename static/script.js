// All requests use the same FastAPI server. API keys never reach the browser.
const $ = id => document.getElementById(id);
let result = null;

async function checkHealth() {
    try {
        const response = await fetch('/health');
        if (!response.ok) throw new Error('Backend unavailable');
        const data = await response.json();
        const mode = $('mode');
        mode.dataset.mode = data.demo ? 'demo' : 'live';
        $('mode-message').textContent = data.demo
            ? 'Demo mode · fictional sample data only; no provider API calls.'
            : 'Live mode · Treg research and configured AI-model usage may incur provider charges.';
        $('submit').disabled = false;
    } catch {
        $('mode').dataset.mode = 'error';
        $('mode-message').textContent = 'Service unavailable · start or reconnect to the research server.';
    }
}

function appendInlineText(parent, text) {
    const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
    let offset = 0;
    for (const match of text.matchAll(pattern)) {
        parent.append(document.createTextNode(text.slice(offset, match.index)));
        const content = match[0];
        const element = document.createElement(content.startsWith('**') ? 'strong' : content.startsWith('`') ? 'code' : 'em');
        element.textContent = content.startsWith('**') ? content.slice(2, -2) : content.slice(1, -1);
        parent.append(element);
        offset = match.index + content.length;
    }
    parent.append(document.createTextNode(text.slice(offset)));
}

function renderReport(markdown) {
    const report = $('report');
    report.replaceChildren();
    let list = null;
    for (const line of String(markdown || '').split(/\r?\n/)) {
        const heading = line.match(/^(#{1,4})\s+(.+)$/);
        const bullet = line.match(/^\s*[-*]\s+(.+)$/);
        const numbered = line.match(/^\s*\d+[.)]\s+(.+)$/);
        if (!line.trim()) {
            list = null;
            continue;
        }
        if (heading) {
            list = null;
            const element = document.createElement(`h${Math.min(heading[1].length + 1, 4)}`);
            appendInlineText(element, heading[2]);
            report.append(element);
        } else if (bullet || numbered) {
            if (!list || list.tagName !== (numbered ? 'OL' : 'UL')) {
                list = document.createElement(numbered ? 'ol' : 'ul');
                report.append(list);
            }
            const item = document.createElement('li');
            appendInlineText(item, (bullet || numbered)[1]);
            list.append(item);
        } else {
            list = null;
            const paragraph = document.createElement('p');
            appendInlineText(paragraph, line);
            report.append(paragraph);
        }
    }
}

function showResult(data) {
    result = data;
    $('result-title').textContent = data.company;
    $('cost').textContent = `Recorded Treg usage: $${Number(data.treg_cost_usd || 0).toFixed(6)} · model-provider charges are not included`;
    renderReport(data.report);
    $('warnings').replaceChildren();
    for (const warning of data.warnings || []) {
        const p = document.createElement('p');
        p.className = 'warning';
        p.textContent = warning;
        $('warnings').append(p);
    }
    $('evidence').replaceChildren();
    for (const row of data.evidence || []) {
        const details = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = `[${row.id}] ${row.source}`;
        const pre = document.createElement('pre');
        pre.textContent = JSON.stringify(row.data, null, 2);
        details.append(summary, pre);
        $('evidence').append(details);
    }
    $('evidence-count').textContent = `${(data.evidence || []).length} sources`;
    $('calls').textContent = JSON.stringify(data.calls || [], null, 2);
    document.querySelectorAll('[data-agent]').forEach(card => {
        const done = (data.completed || []).includes(card.dataset.agent);
        card.classList.toggle('done', done);
        card.classList.remove('active');
        card.querySelector('.agent-state').textContent = done ? 'Complete' : 'Not completed';
    });
    $('results').hidden = false;
    $('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

$('research-form').addEventListener('submit', async event => {
    event.preventDefault();
    $('submit').disabled = true;
    $('results').hidden = true;
    result = null;
    $('status').className = '';
    $('status').textContent = 'Research in progress… this can take a little while.';
    document.querySelectorAll('[data-agent]').forEach(card => {
        card.classList.remove('done');
        card.classList.add('active');
        card.querySelector('.agent-state').textContent = 'In progress';
    });
    try {
        const response = await fetch('/research', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ company_name: $('company').value.trim() })
        });
        let data;
        try {
            data = await response.json();
        } catch {
            throw new Error('The server returned an unreadable response. Please try again.');
        }
        if (!response.ok) {
            throw new Error(typeof data.detail === 'string' ? data.detail : 'Research request failed. Please try again.');
        }
        showResult(data);
        $('status').textContent = data.status === 'partial'
            ? 'Research finished with limitations. Review the warnings and evidence below.'
            : 'Your research brief is ready.';
    } catch (error) {
        $('status').className = 'error';
        $('status').textContent = error.message || 'Research failed. Please try again.';
        document.querySelectorAll('[data-agent]').forEach(card => {
            card.classList.remove('active');
            card.querySelector('.agent-state').textContent = 'Not run';
        });
    } finally {
        $('submit').disabled = false;
    }
});

$('download').addEventListener('click', () => {
    if (!result) return;
    const sources = (result.evidence || []).map(row =>
        `### [${row.id}] ${row.source}\n\n${JSON.stringify(row.data, null, 2)}`
    ).join('\n\n');
    const content = `${result.report || ''}\n\n## Evidence & sources\n\n${sources}`;
    const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' }));
    const link = document.createElement('a');
    const safeCompany = (result.company || 'company').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'company';
    link.href = url;
    link.download = `${safeCompany}-research-brief.md`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
});

checkHealth();
