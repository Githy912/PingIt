const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Database setup
const db = new sqlite3.Database('pingit.db');
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT,
        room TEXT,
        message TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
});

// Store users and rooms
const onlineUsers = new Map(); // ws -> {username, room}
const rooms = {}; // roomName -> Set of ws

wss.on('connection', ws => {
    ws.on('message', msg => {
        let data;
        try { data = JSON.parse(msg.toString()); } catch { return; }

        // Join room
        if (data.type === 'join') {
            const username = data.username.trim() || "Anonymous";
            const room = data.room.trim() || "general";

            onlineUsers.set(ws, { username, room });

            if (!rooms[room]) rooms[room] = new Set();
            rooms[room].add(ws);

            // Send updated online users list
            broadcastUsers(room);

            // Send last 50 messages
            db.all(
                `SELECT * FROM messages WHERE room=? ORDER BY id DESC LIMIT 50`,
                [room],
                (err, rows) => {
                    if (!err) {
                        rows.reverse().forEach(row => {
                            ws.send(JSON.stringify({
                                type: 'message',
                                username: row.username,
                                message: row.message
                            }));
                        });
                    }
                }
            );
            return;
        }

        // Handle chat message
        if (data.type === 'message') {
            const user = onlineUsers.get(ws);
            if (!user) return;

            // Save message to DB
            db.run(`INSERT INTO messages(username, room, message) VALUES(?,?,?)`,
                [user.username, user.room, data.message]);

            // Broadcast to all users in the room
            rooms[user.room]?.forEach(client => {
                if (client.readyState === WebSocket.OPEN) {
                    client.send(JSON.stringify({
                        type: 'message',
                        username: user.username,
                        message: data.message
                    }));
                }
            });
        }
    });

    // Handle disconnect
    ws.on('close', () => {
        const user = onlineUsers.get(ws);
        if (!user) return;

        rooms[user.room]?.delete(ws);
        if (rooms[user.room]?.size === 0) delete rooms[user.room];

        onlineUsers.delete(ws);
        broadcastUsers(user.room);
    });
});

// Broadcast updated online users list to a room
function broadcastUsers(room) {
    const users = [...(rooms[room] || [])].map(ws => onlineUsers.get(ws)?.username);
    rooms[room]?.forEach(ws => {
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({
                type: 'users',
                users
            }));
        }
    });
}

// Start server
server.listen(3000, () => console.log('PingIt server running at http://localhost:3000'));
