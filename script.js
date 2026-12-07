
// ==========================================
// SAMPLE PROCESS DATA
// ==========================================

const sample = [
    { id: 1, at: 0, bt: 0, priority: 0 },
    { id: 2, at: 0, bt: 0, priority: 0 },
    { id: 3, at: 0, bt: 0, priority: 0 },
    { id: 4, at: 0, bt: 0, priority: 0 },
    { id: 5, at: 0, bt: 0, priority: 0 },
    { id: 6, at: 0, bt: 0, priority: 0 }
];

let processes = sample.map(p => ({ ...p }));

const $ = id => document.getElementById(id);


// ==========================================
// RENDER PROCESS INPUTS
// ==========================================

function renderInputs() {
    const body = $("processTable").querySelector("tbody");

    body.innerHTML = "";

    processes.forEach((p, i) => {
        const tr = document.createElement("tr");

        tr.innerHTML = `
            <td>P${p.id}</td>
            <td>
                <input aria-label="P${p.id} arrival time"
                    type="number" min="0" step="1"
                    value="${p.at}" data-i="${i}" data-k="at">
            </td>
            <td>
                <input aria-label="P${p.id} burst time"
                    type="number" min="1" step="1"
                    value="${p.bt}" data-i="${i}" data-k="bt">
            </td>
            <td>
                <input aria-label="P${p.id} priority"
                    type="number" min="1" step="1"
                    value="${p.priority}" data-i="${i}" data-k="priority">
            </td>
            <td>
                <button class="remove" data-remove="${i}"
                    ${processes.length <= 1 ? "disabled" : ""}>
                    Remove
                </button>
            </td>
        `;

        body.appendChild(tr);
    });
}


// ==========================================
// VALIDATE PROCESS INPUTS
// ==========================================

function readInputs() {
    for (const input of $("processTable").querySelectorAll("input")) {
        const p = processes[Number(input.dataset.i)];
        const v = Number(input.value);

        if (
            !Number.isInteger(v) ||
            v < 0 ||
            (input.dataset.k !== "at" && v < 1)
        ) {
            throw Error(
                `${input.getAttribute("aria-label")}: use a valid whole number (arrival ≥ 0; burst/priority ≥ 1).`
            );
        }

        p[input.dataset.k] = v;
    }

    if (processes.length < 1) {
        throw Error("Add at least one process.");
    }
}


// ==========================================
// PROCESS ARRIVAL COMPARATOR
// ==========================================

function cmpArrival(a, b) {
    return a.at - b.at || a.id - b.id;
}


// ==========================================
// CPU SCHEDULING SIMULATION
// ==========================================

function simulate(alg, ps, q) {
    const sorted = ps
        .map(p => ({ ...p, remaining: p.bt }))
        .sort(cmpArrival);

    let t = 0;
    let done = 0;
    let next = 0;

    const segments = [];
    const ready = [];
    const result = {};

    function addSeg(pid, start, end) {
        if (end > start) {
            segments.push({ pid, start, end });
        }
    }

    function addArrivals() {
        while (
            next < sorted.length &&
            sorted[next].at <= t
        ) {
            ready.push(sorted[next++]);
        }
    }

    // ======================================
    // FCFS, SJF AND PRIORITY
    // Non-preemptive algorithms
    // ======================================

    if (alg !== "rr") {

        while (done < sorted.length) {

            addArrivals();

            // Handle CPU idle time
            if (!ready.length) {
                const p = sorted[next];

                addSeg("IDLE", t, p.at);

                t = p.at;

                // Include ALL processes that have arrived
                // before selecting the next process.
                addArrivals();
            }

            let idx = 0;

            // Select the next process
            for (let i = 1; i < ready.length; i++) {
                const a = ready[i];
                const b = ready[idx];

                let better = false;

                if (alg === "sjf") {
                    better =
                        a.bt < b.bt ||
                        (a.bt === b.bt && cmpArrival(a, b) < 0);
                }

                else if (alg === "priority") {
                    better =
                        a.priority < b.priority ||
                        (a.priority === b.priority && cmpArrival(a, b) < 0);
                }

                if (better) {
                    idx = i;
                }
            }

            const p = ready.splice(idx, 1)[0];

            const start = t;

            t += p.bt;

            addSeg(`P${p.id}`, start, t);

            result[p.id] = {
                ct: t,
                wt: 0,
                tat: 0
            };

            done++;
        }
    }

    // ======================================
    // ROUND ROBIN
    // Preemptive algorithm
    // ======================================

    else {

        while (done < sorted.length) {

            addArrivals();

            // Handle CPU idle time
            if (!ready.length) {
                const p = sorted[next];

                addSeg("IDLE", t, p.at);

                t = p.at;

                addArrivals();
            }

            const p = ready.shift();

            const start = t;

            const run = Math.min(q, p.remaining);

            t += run;

            p.remaining -= run;

            addSeg(`P${p.id}`, start, t);

            // New arrivals enter before the expired
            // process is added back to the ready queue.
            addArrivals();

            if (p.remaining > 0) {
                ready.push(p);
            }

            else {
                result[p.id] = {
                    ct: t,
                    wt: 0,
                    tat: 0
                };

                done++;
            }
        }
    }

    // ======================================
    // CALCULATE PROCESS RESULTS
    // ======================================

    const rows = ps.map(p => {
        const r = result[p.id];

        r.tat = r.ct - p.at;
        r.wt = r.tat - p.bt;

        return {
            ...p,
            ...r
        };
    });

    return {
        segments,
        rows
    };
}


// ==========================================
// RUN SIMULATION
// ==========================================

function run() {
    try {
        readInputs();

        const alg = $("algorithm").value;
        const q = Number($("quantum").value);

        if (
            alg === "rr" &&
            (!Number.isInteger(q) || q < 1)
        ) {
            throw Error(
                "Time quantum must be a positive whole number."
            );
        }

        const { segments, rows } = simulate(
            alg,
            processes,
            q
        );

        renderGantt(segments);
        renderResults(rows);

        $("message").textContent = "";
    }

    catch (e) {
        $("message").textContent = e.message;
    }
}


// ==========================================
// RENDER GANTT CHART
// ==========================================

function renderGantt(segs) {
    const el = $("gantt");

    el.className = "gantt";
    el.innerHTML = "";

    const MAX_PER_ROW = 10;

    for (let i = 0; i < segs.length; i += MAX_PER_ROW) {

        const row = document.createElement("div");
        row.className = "gantt-row";

        const group = segs.slice(i, i + MAX_PER_ROW);

        group.forEach(s => {

            const div = document.createElement("div");

            div.className = "segment" +
                (s.pid === "IDLE" ? " idle" : "");

            div.style.flex = "1 1 0";

            div.innerHTML = `
                ${s.pid}
                <small>${s.start} – ${s.end} MS</small>
            `;

            row.appendChild(div);

        });

        el.appendChild(row);
    }
}


// ==========================================
// RENDER PROCESS RESULTS
// ==========================================


function renderResults(rows) {
    const body = $("results").querySelector("tbody");
    body.innerHTML = "";

    rows.sort((a, b) => a.id - b.id);

    rows.forEach(p => {
        const tr = document.createElement("tr");

        tr.innerHTML = `
            <td>P${p.id}</td>
            <td>${p.at}</td>
            <td>${p.bt}</td>
            <td>${p.priority}</td>
            <td>${p.ct}</td>
            <td>${p.ct} - ${p.at} = ${p.tat.toFixed(2)}</td>
            <td>${p.tat.toFixed(2)} - ${p.bt} = ${p.wt.toFixed(2)}</td>
        `;

        body.appendChild(tr);
    });

    const twt = rows.reduce((s, p) => s + p.wt, 0);
    const ttat = rows.reduce((s, p) => s + p.tat, 0);
    const n = rows.length;

    const awt = twt / n;
    const atat = ttat / n;

    const totalRow = document.createElement("tr");

    totalRow.innerHTML = `
        <td colspan="5"><strong>Total:</strong></td>
        <td><strong>${ttat.toFixed(2)}</strong></td>
        <td><strong>${twt.toFixed(2)}</strong></td>
    `;

    body.appendChild(totalRow);

    $("summary").innerHTML = `
        <div class="metric">
            <span>TTAT (sum of all TAT)</span>
            <strong>${ttat.toFixed(2)} MS</strong>
        </div>

        <div class="metric">
            <span>ATAT</span>
            <strong>${atat.toFixed(2)} MS</strong>
        </div>

        <div class="metric">
            <span>TWT (sum of all WT)</span>
            <strong>${twt.toFixed(2)} MS</strong>
        </div>

        <div class="metric">
            <span>AWT</span>
            <strong>${awt.toFixed(2)} MS</strong>
        </div>
    `;
}

// ==========================================
// PROCESS TABLE EVENT LISTENERS
// ==========================================

$("processTable").addEventListener("input", e => {
    if (e.target.dataset.k) {
        processes[Number(e.target.dataset.i)][e.target.dataset.k] =
            Number(e.target.value);
    }
});

$("processTable").addEventListener("click", e => {
    if (e.target.dataset.remove !== undefined) {
        processes.splice(
            Number(e.target.dataset.remove),
            1
        );

        renderInputs();
    }
});


// ==========================================
// ADD NEW PROCESS
// ==========================================

$("addBtn").addEventListener("click", () => {
    processes.push({
        id: Math.max(0, ...processes.map(p => p.id)) + 1,
        at: 0,
        bt: 1,
        priority: 1
    });

    renderInputs();
});


// ==========================================
// RESET SAMPLE PROCESSES
// ==========================================

$("resetBtn").addEventListener("click", () => {
    processes = sample.map(p => ({ ...p }));

    renderInputs();

    $("gantt").className = "gantt empty";

    $("gantt").textContent =
        "Run a simulation to display the schedule.";

    $("results").querySelector("tbody").innerHTML = "";

    $("summary").innerHTML = "";

    $("message").textContent = "";
});

$("results").querySelector("tfoot").innerHTML = "";

// ==========================================
// SIMULATION BUTTON
// ==========================================

$("runBtn").addEventListener("click", run);

// ==========================================
// ALGORITHM SELECTION
// ==========================================

function updateAlgorithmOptions() {
    const algorithm = $("algorithm").value;

    $("quantumWrap").hidden = algorithm !== "rr";
}

$("algorithm").addEventListener(
    "change",
    updateAlgorithmOptions
);

// Set initial visibility
updateAlgorithmOptions();

renderInputs();