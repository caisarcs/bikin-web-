
/* =========================
   SCROLL ANIMATION
========================= */

const observer = new IntersectionObserver(
    (entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add("show");
            }
        });
    },
    {
        threshold: 0.15
    }
);

document.querySelectorAll(".reveal").forEach((element) => {
    observer.observe(element);
});


/* =========================
   HAMBURGER MENU
========================= */

const menuToggle = document.getElementById("menuToggle");
const siteMenu = document.getElementById("siteMenu");

if (menuToggle && siteMenu) {
    function closeMenu() {
        siteMenu.classList.remove("open");
        menuToggle.classList.remove("active");
        menuToggle.setAttribute("aria-expanded", "false");
    }

    menuToggle.addEventListener("click", () => {
        const isOpen = siteMenu.classList.toggle("open");
        menuToggle.classList.toggle("active", isOpen);
        menuToggle.setAttribute("aria-expanded", String(isOpen));
    });

    siteMenu.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", closeMenu);
    });

    document.addEventListener("click", (event) => {
        if (!siteMenu.contains(event.target) && !menuToggle.contains(event.target)) closeMenu();
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closeMenu();
    });
}

/* =========================
   DATABASE FILE & TUGAS
========================= */

const DB_NAME = "PaturPortfolioDB";
const DB_VERSION = 1;
const STORE_NAME = "tasks";

let taskDB = null;

const taskForm = document.getElementById("taskForm");
const taskList = document.getElementById("taskList");
const taskStatus = document.getElementById("taskStatus");
const chooseFileButton = document.getElementById("chooseFileButton");
const selectedFileName = document.getElementById("selectedFileName");
const taskFileInput = document.getElementById("taskFile");

// Bagian penyimpanan hanya dijalankan di halaman yang memiliki form tugas.
// Menu navigasi dan animasi reveal di atas tetap aktif pada semua halaman.
if (taskForm && taskList && taskStatus && chooseFileButton && selectedFileName && taskFileInput) {
    chooseFileButton.addEventListener("click", () => taskFileInput.click());

    taskFileInput.addEventListener("change", () => {
        selectedFileName.textContent = taskFileInput.files[0]
            ? taskFileInput.files[0].name
            : "Belum ada file dipilih";
    });


    function openTaskDatabase() {
        return new Promise((resolve, reject) => {

            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = () => {
                const db = request.result;

                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME, {
                        keyPath: "id"
                    });
                }
            };

            request.onsuccess = () => {
                resolve(request.result);
            };

            request.onerror = () => {
                reject(request.error);
            };

        });
    }


    /* SIMPAN TUGAS */

    function saveTask(task) {
        return new Promise((resolve, reject) => {

            const transaction = taskDB.transaction(
                STORE_NAME,
                "readwrite"
            );

            transaction.objectStore(STORE_NAME).put(task);

            transaction.oncomplete = resolve;

            transaction.onerror = () => {
                reject(transaction.error);
            };

            transaction.onabort = () => {
                reject(transaction.error);
            };

        });
    }


    /* AMBIL SEMUA TUGAS */

    function getTasks() {
        return new Promise((resolve, reject) => {

            const transaction = taskDB.transaction(
                STORE_NAME,
                "readonly"
            );

            const request = transaction
                .objectStore(STORE_NAME)
                .getAll();

            request.onsuccess = () => {
                resolve(request.result);
            };

            request.onerror = () => {
                reject(request.error);
            };

        });
    }


    /* HAPUS TUGAS */

    function deleteTask(id) {
        return new Promise((resolve, reject) => {

            const transaction = taskDB.transaction(
                STORE_NAME,
                "readwrite"
            );

            transaction.objectStore(STORE_NAME).delete(id);

            transaction.oncomplete = resolve;

            transaction.onerror = () => {
                reject(transaction.error);
            };

        });
    }


    /* FORMAT UKURAN FILE */

    function formatSize(size) {

        if (size < 1024) {
            return size + " B";
        }

        if (size < 1024 * 1024) {
            return (size / 1024).toFixed(1) + " KB";
        }

        return (size / (1024 * 1024)).toFixed(2) + " MB";
    }


    /* TAMPILKAN TUGAS */

    async function renderTasks() {

        const tasks = await getTasks();

        tasks.sort((a, b) => b.createdAt - a.createdAt);

        taskList.innerHTML = "";

        if (tasks.length === 0) {

            const empty = document.createElement("div");

            empty.className = "empty-tasks";
            empty.textContent = "Belum ada tugas. Tambahkan tugas pertama kamu!";

            taskList.appendChild(empty);

            return;
        }

        tasks.forEach((task) => {

            const card = document.createElement("article");
            card.className = "task-card";

            const title = document.createElement("h3");
            title.textContent = task.title;

            const description = document.createElement("p");
            description.textContent = task.description ||
                "Tidak ada deskripsi.";

            const date = document.createElement("div");
            date.className = "task-meta";
            date.textContent =
                "Disimpan: " +
                new Date(task.createdAt).toLocaleDateString("id-ID");

            const actions = document.createElement("div");
            actions.className = "task-actions";

            card.append(title, description, date);

            if (task.file) {

                const fileInfo = document.createElement("div");
                fileInfo.className = "task-meta";

                fileInfo.textContent =
                    "📎 " + task.file.name +
                    " (" + formatSize(task.file.size) + ")";

                const downloadButton = document.createElement("button");

                downloadButton.type = "button";
                downloadButton.className = "task-download";
                downloadButton.textContent = "Unduh File";

                downloadButton.addEventListener("click", () => {

                    const url = URL.createObjectURL(task.file.blob);

                    const link = document.createElement("a");

                    link.href = url;
                    link.download = task.file.name;

                    document.body.appendChild(link);
                    link.click();
                    link.remove();

                    setTimeout(() => {
                        URL.revokeObjectURL(url);
                    }, 1000);

                });

                actions.appendChild(downloadButton);
                card.appendChild(fileInfo);
            }

            const deleteButton = document.createElement("button");

            deleteButton.type = "button";
            deleteButton.className = "task-delete";
            deleteButton.textContent = "Hapus";

            deleteButton.addEventListener("click", async () => {

                const approved = confirm("Hapus tugas ini?");

                if (!approved) return;

                try {
                    await deleteTask(task.id);
                    await renderTasks();

                    taskStatus.textContent = "Tugas berhasil dihapus.";

                } catch (error) {
                    taskStatus.textContent = "Gagal menghapus tugas.";
                }

            });

            actions.appendChild(deleteButton);

            card.appendChild(actions);

            taskList.appendChild(card);

        });

    }


    /* TAMBAH TUGAS */

    taskForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        const title = document.getElementById("taskTitle").value.trim();

        const description = document
            .getElementById("taskDescription")
            .value.trim();

        const fileInput = document.getElementById("taskFile");

        const file = fileInput.files[0] || null;

        if (!title) {
            taskStatus.textContent = "Nama tugas wajib diisi.";
            return;
        }

        if (file && file.size > 25 * 1024 * 1024) {
            taskStatus.textContent =
                "Ukuran file terlalu besar. Maksimal 25 MB.";
            return;
        }

        const task = {
            id: Date.now().toString(36) +
                Math.random().toString(36).slice(2),

            title: title,
            description: description,

            file: file ? {
                name: file.name,
                size: file.size,
                blob: file
            } : null,

            createdAt: Date.now()
        };

        try {

            await saveTask(task);

            taskForm.reset();
            selectedFileName.textContent = "Belum ada file dipilih";

            await renderTasks();

            taskStatus.textContent = "Tugas berhasil disimpan!";

        } catch (error) {

            console.error(error);

            taskStatus.textContent =
                "Gagal menyimpan. Penyimpanan browser mungkin penuh.";

        }

    });


    /* JALANKAN DATABASE */

    async function initializeTasks() {

        try {

            if (!("indexedDB" in window)) {
                throw new Error("IndexedDB tidak tersedia.");
            }

            taskDB = await openTaskDatabase();

            await renderTasks();

        } catch (error) {

            console.error(error);

            taskStatus.textContent =
                "Penyimpanan tugas tidak tersedia di browser ini.";

        }

    }

    initializeTasks();
}

