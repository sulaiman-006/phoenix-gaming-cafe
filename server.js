const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 8000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

// ================================
// MYSQL CONNECTION (AIVEN / LOCAL)
// ================================

const db = mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "sulai@",
    database: process.env.DB_NAME || "phoenix_cafe",
    port: Number(process.env.DB_PORT) || 3306,
    multipleStatements: true,
    ssl: process.env.DB_HOST ? { rejectUnauthorized: false } : false
});

db.connect((err) => {
    if (err) {
        console.error("❌ MySQL connection failed:", err.message);
        return;
    }

    console.log("✅ MySQL connected successfully!");

    const createTableQuery = `
        CREATE TABLE IF NOT EXISTS bookings (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            phone VARCHAR(50) NOT NULL,
            experience VARCHAR(100) NOT NULL,
            booking_date DATE NOT NULL,
            start_time VARCHAR(50) NOT NULL,
            end_time VARCHAR(50) NOT NULL,
            players VARCHAR(50) NOT NULL,
            duration VARCHAR(50) NOT NULL,
            notes TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    `;

    db.query(createTableQuery, (tableErr) => {
        if (tableErr) {
            console.error("❌ Error creating table:", tableErr.message);
        } else {
            console.log("✅ Bookings table ready!");
        }
    });
});

// ================================
// HOME PAGE
// ================================

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

// ================================
// BOOKING API (WITH SLOT CLASH CHECK)
// ================================

app.post("/api/bookings", (req, res) => {
    const {
        name,
        phone,
        experience,
        date,
        startTime,
        start_time,
        endTime,
        end_time,
        players,
        duration,
        notes
    } = req.body;

    const finalStartTime = startTime || start_time;
    const finalEndTime = endTime || end_time;

    if (!name || !phone || !experience || !date || !finalStartTime || !finalEndTime || !players || !duration) {
        return res.status(400).json({
            success: false,
            message: "Please fill all required fields."
        });
    }

    // Check if same experience, date & start_time slot is already booked
    const checkSql = `
        SELECT * FROM bookings
        WHERE experience = ? AND booking_date = ? AND start_time = ?
    `;

    db.query(checkSql, [experience, date, finalStartTime], (checkErr, checkResults) => {
        if (checkErr) {
            console.error("❌ Slot check error:", checkErr.message);
            return res.status(500).json({
                success: false,
                message: "Database error during check."
            });
        }

        if (checkResults.length > 0) {
            return res.status(400).json({
                success: false,
                message: `⚠️ Sorry! The ${finalStartTime} slot for ${experience} on ${date} is already booked. Please choose another time!`
            });
        }

        const insertSql = `
            INSERT INTO bookings
            (name, phone, experience, booking_date, start_time, end_time, players, duration, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;

        const values = [
            name,
            phone,
            experience,
            date,
            finalStartTime,
            finalEndTime,
            players,
            duration,
            notes || ""
        ];

        db.query(insertSql, values, (insertErr, result) => {
            if (insertErr) {
                console.error("❌ Database insert error:", insertErr.message);
                return res.status(500).json({
                    success: false,
                    message: "Booking could not be saved."
                });
            }

            return res.status(201).json({
                success: true,
                message: `Slot Booking Successful! ID: ${result.insertId}`,
                bookingId: result.insertId
            });
        });
    });
});

// ================================
// ADMIN STATS API (Summary Counts)
// ================================

app.get("/api/admin/stats", (req, res) => {
    const sql = `
        SELECT
            COUNT(*) AS total_customers,
            SUM(CASE WHEN experience = 'PlayStation' THEN 1 ELSE 0 END) AS ps_count,
            SUM(CASE WHEN experience = 'Steering Racing' THEN 1 ELSE 0 END) AS steering_count,
            SUM(CASE WHEN experience = 'VR' THEN 1 ELSE 0 END) AS vr_count
        FROM bookings
    `;

    db.query(sql, (err, results) => {
        if (err) {
            console.error("❌ Stats error:", err.message);
            return res.status(500).json({ success: false, message: "Could not fetch stats" });
        }

        return res.json({
            success: true,
            stats: results[0]
        });
    });
});

// ================================
// GET ALL BOOKINGS (Sorted ID ASC)
// ================================

app.get("/api/bookings", (req, res) => {
    db.query("SELECT * FROM bookings ORDER BY id ASC", (err, results) => {
        if (err) {
            console.error("❌ Fetch bookings error:", err.message);
            return res.status(500).json({
                success: false,
                message: "Could not get bookings."
            });
        }

        return res.json({
            success: true,
            bookings: results
        });
    });
});

// ================================
// DELETE BOOKING & RE-ORDER IDs
// ================================

app.delete("/api/bookings/:id", (req, res) => {
    const bookingId = req.params.id;

    db.query("DELETE FROM bookings WHERE id = ?", [bookingId], (err) => {
        if (err) {
            console.error("❌ Delete error:", err.message);
            return res.status(500).json({ success: false, message: "Failed to delete booking" });
        }

        const reorderSql = `
            SET @count = 0;
            UPDATE bookings SET id = (@count := @count + 1);
            ALTER TABLE bookings AUTO_INCREMENT = 1;
        `;

        db.query(reorderSql, (reorderErr) => {
            if (reorderErr) {
                console.error("⚠️ Reorder warning:", reorderErr.message);
            }
            return res.json({
                success: true,
                message: "Booking deleted and IDs reordered successfully!"
            });
        });
    });
});

// ================================
// START SERVER
// ================================

app.listen(PORT, () => {
    console.log("");
    console.log("====================================");
    console.log("🔥 PHOENIX GAME CAFE SERVER");
    console.log("====================================");
    console.log(`🌐 Website: http://localhost:${PORT}`);
    console.log(`📋 Bookings API: http://localhost:${PORT}/api/bookings`);
    console.log("====================================");
});
