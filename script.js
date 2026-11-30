async function loadAllData() {
    await fetchBookings();
    await fetchStats();
}

function formatToAMPM(timeStr) {
    if (!timeStr || !timeStr.includes(":")) return timeStr || "-";
    const [hStr, mStr] = timeStr.split(":");
    const h = parseInt(hStr, 10);
    const m = parseInt(mStr, 10);
    if (isNaN(h) || isNaN(m)) return timeStr;
    const period = h >= 12 ? "PM" : "AM";
    const hour12 = h % 12 || 12;
    return `${hour12}:${String(m).padStart(2, "0")} ${period}`;
}

function calculateEndTimeFromStart(startTime, durationStr) {
    if (!startTime || !startTime.includes(":")) return "-";
    const [hours, mins] = startTime.split(":").map(Number);
    if (isNaN(hours) || isNaN(mins)) return "-";

    let addMins = 60;
    if (durationStr) {
        const hourMatch = durationStr.match(/(\d+(?:\.\d+)?)\s*hour/i);
        const minMatch = durationStr.match(/(\d+)\s*min/i);
        if (hourMatch) {
            addMins = Math.round(parseFloat(hourMatch[1]) * 60);
        } else if (minMatch) {
            addMins = parseInt(minMatch[1], 10);
        }
    }

    const dateObj = new Date(0, 0, 0, hours, mins + addMins);
    const endH = dateObj.getHours();
    const endM = dateObj.getMinutes();
    const period = endH >= 12 ? "PM" : "AM";
    const hour12 = endH % 12 || 12;
    return `${hour12}:${String(endM).padStart(2, "0")} ${period}`;
}

async function fetchBookings() {
    const tbody = document.getElementById("booking-rows");
    if (!tbody) return;

    try {
        const response = await fetch("/api/bookings");
        const data = await response.json();

        if (data.success && data.bookings.length > 0) {
            tbody.innerHTML = "";
            data.bookings.forEach((b, index) => {
                const d = new Date(b.booking_date);
                const formattedDate = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
                const startTimeFormatted = formatToAMPM(b.start_time);
                const endTimeFormatted = b.end_time
                    ? formatToAMPM(b.end_time)
                    : calculateEndTimeFromStart(b.start_time, b.duration);

                const row = `
                    <tr>
                        <td><strong>${index + 1}</strong></td>
                        <td><strong>${b.name}</strong></td>
                        <td>${b.phone}</td>
                        <td>${b.experience}</td>
                        <td>${formattedDate}</td>
                        <td>${startTimeFormatted}</td>
                        <td>${endTimeFormatted}</td>
                        <td>${b.players}</td>
                        <td>${b.duration}</td>
                        <td>${b.notes || "-"}</td>
                        <td>
                            <button class="delete-btn" onclick="deleteBooking(${b.id})">🗑️ Delete</button>
                        </td>
                    </tr>
                `;
                tbody.innerHTML += row;
            });
        } else {
            tbody.innerHTML = '<tr><td colspan="11" class="no-data">No bookings found yet.</td></tr>';
        }
    } catch (error) {
        console.error("Error fetching bookings:", error);
    }
}

async function fetchStats() {
    const totalElem = document.getElementById("totalCustomers");
    if (!totalElem) return;

    try {
        const response = await fetch("/api/admin/stats");
        const data = await response.json();

        if (data.success && data.stats) {
            document.getElementById("totalCustomers").innerText = data.stats.total_customers || 0;
            document.getElementById("psCount").innerText = data.stats.ps_count || 0;
            document.getElementById("steeringCount").innerText = data.stats.steering_count || 0;
            document.getElementById("vrCount").innerText = data.stats.vr_count || 0;
        }
    } catch (err) {
        console.error("Error loading stats:", err);
    }
}

async function deleteBooking(id) {
    if (confirm("Are you sure you want to delete this booking?")) {
        try {
            const response = await fetch("/api/bookings/" + id, { method: "DELETE" });
            const data = await response.json();
            if (data.success) {
                loadAllData();
            } else {
                alert("Error deleting booking!");
            }
        } catch (err) {
            console.error(err);
            alert("Failed to delete!");
        }
    }
}

// 🕒 AUTOMATIC DURATION CALCULATION BETWEEN START TIME AND END TIME
const startTimeInput = document.getElementById("startTime");
const endTimeInput = document.getElementById("endTime");
const durationInput = document.getElementById("duration");

function calculateDuration() {
    if (!startTimeInput || !endTimeInput || !durationInput) return;
    const start = startTimeInput.value;
    const end = endTimeInput.value;

    if (start && end) {
        const [startH, startM] = start.split(":").map(Number);
        const [endH, endM] = end.split(":").map(Number);

        const startDate = new Date(0, 0, 0, startH, startM);
        const endDate = new Date(0, 0, 0, endH, endM);

        const diffMs = endDate - startDate;
        if (diffMs <= 0) {
            durationInput.value = "";
            return;
        }

        const diffMins = Math.floor(diffMs / 60000);
        if (diffMins === 30) {
            durationInput.value = "30 minutes";
        } else if (diffMins === 60) {
            durationInput.value = "1 hour";
        } else if (diffMins > 60) {
            const hours = (diffMins / 60).toFixed(1);
            durationInput.value = hours.endsWith(".0") ? parseInt(hours, 10) + " hours" : hours + " hours";
        } else {
            durationInput.value = diffMins + " minutes";
        }
    }
}

if (startTimeInput && endTimeInput) {
    startTimeInput.addEventListener("change", calculateDuration);
    endTimeInput.addEventListener("change", calculateDuration);
}

// Experience card quick-select & mobile menu
document.querySelectorAll(".card-link[data-experience]").forEach((link) => {
    link.addEventListener("click", () => {
        const expSelect = document.getElementById("experience");
        if (expSelect) {
            expSelect.value = link.getAttribute("data-experience");
        }
    });
});

const menuToggle = document.getElementById("menuToggle");
const navMenu = document.getElementById("navMenu");
if (menuToggle && navMenu) {
    menuToggle.addEventListener("click", () => {
        const isOpen = navMenu.classList.toggle("open");
        menuToggle.setAttribute("aria-expanded", String(isOpen));
    });
}

const yearEl = document.getElementById("year");
if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
}

// FORM SUBMISSION HANDLING
const bookingForm = document.getElementById("bookingForm");
if (bookingForm) {
    bookingForm.addEventListener("submit", async function (e) {
        e.preventDefault();
        calculateDuration();

        const formData = {
            name: document.getElementById("name").value.trim(),
            phone: document.getElementById("phone").value.trim(),
            experience: document.getElementById("experience").value,
            date: document.getElementById("date").value,
            startTime: document.getElementById("startTime").value,
            endTime: document.getElementById("endTime").value,
            players: document.getElementById("players").value,
            duration: document.getElementById("duration").value.trim(),
            notes: document.getElementById("notes").value.trim()
        };

        if (!formData.duration) {
            alert("Please select a valid End Time later than Start Time.");
            return;
        }

        try {
            const response = await fetch("/api/bookings", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData)
            });

            const data = await response.json();

            if (data.success) {
                alert("🎉 " + data.message);
                bookingForm.reset();
                if (durationInput) durationInput.value = "";
            } else {
                alert(data.message);
            }
        } catch (error) {
            console.error("Error:", error);
            alert("Something went wrong! Please try again.");
        }
    });
}

loadAllData();

if (document.getElementById("booking-rows")) {
    setInterval(() => {
        loadAllData();
    }, 4000);
}
