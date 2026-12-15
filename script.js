/* =====================================
   ATTENDIFY PRO - MAIN JAVASCRIPT
===================================== */

"use strict";

// STORAGE AND LOGIN DETAILS
const STORE_STUDENTS = "attendify_students_v1";
const STORE_ATTENDANCE = "attendify_attendance_v1";

const ADMIN_EMAIL = "admin@attendify.com";
const ADMIN_PASSWORD = "Admin@123";

// APPLICATION DATA
let students = readStore(STORE_STUDENTS, []);
let attendance = readStore(STORE_ATTENDANCE, []);

let scanner = null;
let editingId = "";

// GET ELEMENT BY ID
function $(id) {
    return document.getElementById(id);
}

// LOAD DATA FROM LOCAL STORAGE
function readStore(key, fallback) {
    try {
        return JSON.parse(localStorage.getItem(key)) || fallback;
    } catch {
        return fallback;
    }
}

// SAVE DATA
function saveData() {
    localStorage.setItem(
        STORE_STUDENTS,
        JSON.stringify(students)
    );

    localStorage.setItem(
        STORE_ATTENDANCE,
        JSON.stringify(attendance)
    );
}

// SAFE HTML TEXT
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[c]));
}

// TODAY'S DATE
function dateKey(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// CURRENT TIME
function timeNow() {
    return new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
    });
}

// SHOW MESSAGE
function showMessage(message, good = true) {
    const target = $("scannerMessage");

    if (target) {
        target.textContent = message;
        target.style.color = good ? "#15935c" : "#d92748";
    } else {
        alert(message);
    }
}

/* =====================================
   LOGIN AND LOGOUT
===================================== */

// SHOW LOGIN, LOGOUT OR APP SCREEN
function showScreen(screen) {
    $("loginPage").classList.toggle("hidden", screen !== "login");
    $("logoutPage").classList.toggle("hidden", screen !== "logout");
    $("appPage").classList.toggle("hidden", screen !== "app");
}

// LOGIN FUNCTION
function login(email, password) {
    if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
        sessionStorage.setItem("attendify_logged_in", "yes");

        showScreen("app");
        showView("dashboard");
        refreshAll();

    } else {
        alert("Incorrect email or password. Please try again.");
    }
}

// LOGOUT FUNCTION
function logout() {
    if (scanner) {
        stopScanner();
    }

    sessionStorage.removeItem("attendify_logged_in");
    showScreen("logout");
}

// BACK TO LOGIN
$("backToLogin").addEventListener("click", () => {
    showScreen("login");
});

/* =====================================
   PAGE NAVIGATION
===================================== */

function showView(name) {

    document.querySelectorAll(".view").forEach(view => {
        view.classList.add("hidden");
    });

    const target = $(name + "View");

    if (target) {
        target.classList.remove("hidden");
    }

    document.querySelectorAll(".nav-link").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.view === name
        );
    });

    if (name === "dashboard") renderDashboard();
    if (name === "students") renderStudents();
    if (name === "attendance") renderAttendance();
}

// NAVIGATION BUTTONS
document.querySelectorAll("[data-view]").forEach(button => {
    button.addEventListener("click", () => {
        showView(button.dataset.view);
    });
});

// LOGOUT BUTTON
$("logoutBtn").addEventListener("click", logout);

/* =====================================
   DASHBOARD
===================================== */

function renderDashboard() {

    const today = dateKey();

    const todaysRecords = attendance.filter(row => {
        return row.date === today;
    });

    const present = todaysRecords.length;
    const total = students.length;

    $("totalStudents").textContent = total;
    $("presentToday").textContent = present;

    $("absentToday").textContent = Math.max(
        total - present,
        0
    );

    $("attendanceRate").textContent = total
        ? Math.round((present / total) * 100) + "%"
        : "0%";

    $("todayLabel").textContent =
        "Today: " +
        new Date().toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric"
        });

    // RECENT ATTENDANCE
    const recent = [...attendance]
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 5);

    $("recentTable").innerHTML = recent.length
        ? recent.map(row => `
            <tr>
                <td>${escapeHTML(row.name)}</td>
                <td>${escapeHTML(row.className)}</td>
                <td>${escapeHTML(row.date)}</td>
                <td>${escapeHTML(row.time)}</td>
                <td><span class="status-present">Present</span></td>
            </tr>
        `).join("")
        : `
            <tr>
                <td colspan="5" class="empty-cell">
                    No attendance records yet.
                </td>
            </tr>
        `;
}

/* =====================================
   STUDENT MANAGEMENT
===================================== */

// RESET STUDENT FORM
function resetStudentForm() {
    $("studentForm").reset();

    editingId = "";
    $("editStudentId").value = "";

    $("studentFormTitle").textContent = "Register New Student";

    $("cancelEdit").classList.add("hidden");
}

// REGISTER OR UPDATE STUDENT
$("studentForm").addEventListener("submit", event => {

    event.preventDefault();

    const name = $("studentName").value.trim();
    const className = $("studentClass").value.trim();
    const email = $("studentEmail").value.trim();

    if (!name || !className || !email) {
        return alert("Please fill all fields.");
    }

    // UPDATE EXISTING STUDENT
    if (editingId) {

        const row = students.find(s => s.id === editingId);

        if (row) {
            Object.assign(row, {
                name,
                className,
                email
            });
        }

        alert("Student details updated.");

    } else {

        // CHECK DUPLICATE EMAIL
        const duplicateEmail = students.some(s =>
            s.email.toLowerCase() === email.toLowerCase()
        );

        if (duplicateEmail) {
            return alert("A student with this email is already registered.");
        }

        // CREATE NEW STUDENT
        students.push({
            id: "STU-" + Date.now().toString().slice(-8),
            name,
            className,
            email,
            createdAt: Date.now()
        });

        alert("Student registered successfully.");
    }

    saveData();
    resetStudentForm();
    refreshAll();
});

// CANCEL EDIT
$("cancelEdit").addEventListener("click", resetStudentForm);

// STUDENT SEARCH
$("studentSearch").addEventListener("input", renderStudents);

// EXPORT STUDENTS
$("exportStudents").addEventListener("click", exportStudents);

// DISPLAY STUDENTS
function renderStudents() {

    const query = $("studentSearch").value.toLowerCase().trim();

    const filtered = students.filter(s => {
        return [s.id, s.name, s.className, s.email]
            .some(value => value.toLowerCase().includes(query));
    });

    $("studentCountLabel").textContent =
        `${students.length} student${students.length === 1 ? "" : "s"}`;

    $("studentsTable").innerHTML = filtered.length
        ? filtered.map(s => `
            <tr>
                <td>${escapeHTML(s.id)}</td>
                <td>${escapeHTML(s.name)}</td>
                <td>${escapeHTML(s.className)}</td>
                <td>${escapeHTML(s.email)}</td>

                <td>
                    <button class="row-action qr-button"
                        data-action="qr"
                        data-id="${escapeHTML(s.id)}">
                        View QR
                    </button>
                </td>

                <td>
                    <button class="row-action"
                        data-action="edit"
                        data-id="${escapeHTML(s.id)}">
                        Edit
                    </button>

                    <button class="row-action delete"
                        data-action="delete"
                        data-id="${escapeHTML(s.id)}">
                        Delete
                    </button>
                </td>
            </tr>
        `).join("")
        : `
            <tr>
                <td colspan="6" class="empty-cell">
                    No students found.
                </td>
            </tr>
        `;
}

// STUDENT TABLE ACTIONS
$("studentsTable").addEventListener("click", event => {

    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const student = students.find(s => {
        return s.id === button.dataset.id;
    });

    if (!student) return;

    // EDIT STUDENT
    if (button.dataset.action === "edit") {

        editingId = student.id;

        $("editStudentId").value = student.id;
        $("studentName").value = student.name;
        $("studentClass").value = student.className;
        $("studentEmail").value = student.email;

        $("studentFormTitle").textContent = "Edit Student";
        $("cancelEdit").classList.remove("hidden");

        $("studentForm").scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    // DELETE STUDENT
    if (button.dataset.action === "delete") {

        if (!confirm(
            `Delete ${student.name}? This also removes their attendance history.`
        )) {
            return;
        }

        students = students.filter(s => s.id !== student.id);

        attendance = attendance.filter(a => {
            return a.studentId !== student.id;
        });

        saveData();
        refreshAll();
    }

    // SHOW QR CODE
    if (button.dataset.action === "qr") {
        openQR(student);
    }
});

/* =====================================
   QR CODE GENERATOR
===================================== */

function openQR(student) {

    $("qrStudentName").textContent =
        student.name + " • " + student.className;

    $("qrStudentId").textContent = student.id;

    $("qrCode").innerHTML = "";

    $("qrModal").classList.remove("hidden");

    if (typeof QRCode === "undefined") {
        $("qrCode").textContent =
            "QR library did not load. Check your internet connection.";
        return;
    }

    new QRCode($("qrCode"), {
        text: student.id,
        width: 220,
        height: 220,
        correctLevel: QRCode.CorrectLevel.H
    });
}

// CLOSE QR POPUP
$("closeQr").addEventListener("click", () => {
    $("qrModal").classList.add("hidden");
});

$("qrModal").addEventListener("click", event => {
    if (event.target === $("qrModal")) {
        $("qrModal").classList.add("hidden");
    }
});

// PRINT QR CODE
$("printQr").addEventListener("click", () => {
    window.print();
});

/* =====================================
   ATTENDANCE MANAGEMENT
===================================== */

// MARK STUDENT PRESENT
function markPresent(studentId) {

    const student = students.find(s => {
        return s.id === studentId.trim();
    });

    if (!student) {
        showMessage("Student ID was not found.", false);
        return false;
    }

    const today = dateKey();

    // PREVENT DUPLICATE ATTENDANCE
    const alreadyMarked = attendance.some(a => {
        return a.studentId === student.id && a.date === today;
    });

    if (alreadyMarked) {
        showMessage(
            `${student.name} is already marked present today.`,
            false
        );
        return false;
    }

    // SAVE ATTENDANCE
    attendance.push({
        studentId: student.id,
        name: student.name,
        className: student.className,
        date: today,
        time: timeNow(),
        createdAt: Date.now(),
        status: "Present"
    });

    saveData();
    refreshAll();

    showMessage(`Attendance marked for ${student.name}.`);

    return true;
}

// MANUAL ATTENDANCE BUTTON
$("manualMark").addEventListener("click", () => {

    const id = $("manualStudentId").value.trim();

    if (!id) {
        return showMessage("Enter a student ID first.", false);
    }

    if (markPresent(id)) {
        $("manualStudentId").value = "";
    }
});

// ATTENDANCE SEARCH
$("attendanceSearch").addEventListener("input", renderAttendance);

// DATE FILTER
$("attendanceDate").addEventListener("change", renderAttendance);

// EXPORT ATTENDANCE
$("exportAttendance").addEventListener("click", exportAttendance);

// DISPLAY ATTENDANCE HISTORY
function renderAttendance() {

    const query = $("attendanceSearch").value.toLowerCase().trim();
    const date = $("attendanceDate").value;

    const rows = [...attendance].filter(a => {

        const searchMatch = [
            a.studentId,
            a.name,
            a.className
        ].some(value => value.toLowerCase().includes(query));

        return searchMatch && (!date || a.date === date);

    }).sort((a, b) => b.createdAt - a.createdAt);

    $("attendanceCountLabel").textContent =
        `${rows.length} record${rows.length === 1 ? "" : "s"}`;

    $("attendanceTable").innerHTML = rows.length
        ? rows.map(a => `
            <tr>
                <td>${escapeHTML(a.studentId)}</td>
                <td>${escapeHTML(a.name)}</td>
                <td>${escapeHTML(a.className)}</td>
                <td>${escapeHTML(a.date)}</td>
                <td>${escapeHTML(a.time)}</td>
                <td><span class="status-present">Present</span></td>
            </tr>
        `).join("")
        : `
            <tr>
                <td colspan="6" class="empty-cell">
                    No attendance records found.
                </td>
            </tr>
        `;
}

/* =====================================
   QR CAMERA SCANNER
===================================== */

// START CAMERA SCANNER
$("startScanner").addEventListener("click", async () => {

    if (typeof Html5Qrcode === "undefined") {
        return showMessage(
            "Scanner library unavailable. Check internet.",
            false
        );
    }

    if (scanner) {
        return showMessage("Scanner is already running.", false);
    }

    scanner = new Html5Qrcode("reader");

    try {

        await scanner.start(
            { facingMode: "environment" },
            {
                fps: 10,
                qrbox: {
                    width: 240,
                    height: 240
                }
            },
            decodedText => {

                stopScanner();
                markPresent(decodedText);

            },
            () => {}
        );

        showMessage(
            "Camera scanner started. Point it at a student QR code."
        );

    } catch (error) {

        scanner = null;

        showMessage(
            "Could not start camera. Allow camera permission and use localhost or HTTPS.",
            false
        );
    }
});

// STOP CAMERA SCANNER
async function stopScanner() {

    if (!scanner) return;

    try {

        if (scanner.isScanning) {
            await scanner.stop();
        }

        scanner.clear();

    } catch (error) {
        console.warn("Scanner stop:", error);
    }

    scanner = null;
}

$("stopScanner").addEventListener("click", async () => {

    await stopScanner();

    showMessage("Scanner stopped.");
});

/* =====================================
   CSV EXPORT
===================================== */

// DOWNLOAD CSV FILE
function csvDownload(filename, rows) {

    if (!rows.length) {
        return alert("There is no data to export.");
    }

    const content = rows.map(row => {

        return row.map(value => {

            return `"${String(value ?? "").replace(/"/g, '""')}"`;

        }).join(",");

    }).join("\r\n");

    const blob = new Blob(
        ["\uFEFF" + content],
        { type: "text/csv;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    link.click();

    URL.revokeObjectURL(url);
}

// EXPORT STUDENT LIST
function exportStudents() {

    csvDownload(
        "Attendify_Students.csv",
        [
            ["Student ID", "Name", "Class", "Email"],
            ...students.map(s => [
                s.id,
                s.name,
                s.className,
                s.email
            ])
        ]
    );
}

// EXPORT ATTENDANCE LIST
function exportAttendance() {

    csvDownload(
        "Attendify_Attendance.csv",
        [
            ["Student ID", "Name", "Class", "Date", "Time", "Status"],
            ...attendance.map(a => [
                a.studentId,
                a.name,
                a.className,
                a.date,
                a.time,
                a.status
            ])
        ]
    );
}

/* =====================================
   REFRESH ALL DATA
===================================== */

function refreshAll() {
    renderDashboard();
    renderStudents();
    renderAttendance();
}

/* =====================================
   LOGIN FORM
===================================== */

$("loginForm").addEventListener("submit", event => {

    event.preventDefault();

    const email = $("loginEmail").value.trim();
    const password = $("loginPassword").value;

    login(email, password);
});

/* =====================================
   MOBILE MENU BUTTON
===================================== */

$("menuToggle").addEventListener("click", () => {
    $("appPage").classList.toggle("menu-collapsed");
});

/* =====================================
   APPLICATION START
===================================== */

document.addEventListener("DOMContentLoaded", () => {

    if (sessionStorage.getItem("attendify_logged_in") === "yes") {

        showScreen("app");
        showView("dashboard");
        refreshAll();

    } else {

        showScreen("login");
    }
});