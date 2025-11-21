let ws, username, room;

const loginDiv=document.getElementById('loginDiv');
const chatDiv=document.getElementById('chatDiv');
const usernameInput=document.getElementById('username');
const roomInput=document.getElementById('room');
const joinBtn=document.getElementById('joinBtn');

const messagesDiv=document.getElementById('messages');
const input=document.getElementById('messageInput');
const sendBtn=document.getElementById('sendBtn');
const usersList=document.getElementById('usersList');
const roomNameDisplay=document.getElementById('roomName');

const roomsList = document.getElementById('roomsList');
const newRoomInput = document.getElementById('newRoom');
const addRoomBtn = document.getElementById('addRoomBtn');

let pinnedRooms = [];  // Array of room names
let currentRoom = 'general';

// Add a room to pinned sidebar
addRoomBtn.addEventListener('click', () => {
    const roomName = newRoomInput.value.trim();
    if (!roomName || pinnedRooms.includes(roomName)) return;

    pinnedRooms.push(roomName);
    renderRooms();
    newRoomInput.value = '';
});

// Render rooms in sidebar
function renderRooms() {
    roomsList.innerHTML = '';
    pinnedRooms.forEach(room => {
        const li = document.createElement('li');
        li.textContent = `# ${room}`;
        li.style.cursor = 'pointer';
        li.addEventListener('click', () => switchRoom(room));
        roomsList.appendChild(li);
    });
}

// Switch room
function switchRoom(room) {
    if (room === currentRoom) return;
    currentRoom = room;

    // Clear messages
    messagesDiv.innerHTML = '';

    // Send join message to server
    ws.send(JSON.stringify({ type: 'join', username: myUsername, room: currentRoom }));
    roomNameDisplay.textContent = `#${currentRoom}`;
}


joinBtn.addEventListener('click',()=>{
    username=usernameInput.value.trim()||"Anonymous";
    room=roomInput.value.trim()||"general";
    startChat();
});

function startChat(){
    loginDiv.style.display='none';
    chatDiv.style.display='flex';
    roomNameDisplay.textContent=`#${room}`;

    ws=new WebSocket(`ws://${window.location.hostname}:3000`);

    ws.onopen=()=>{ ws.send(JSON.stringify({type:'join',username,room})); }

    ws.onmessage=async event=>{
        let text=event.data;
        if(event.data instanceof Blob) text=await event.data.text();

        try{
            const data=JSON.parse(text);
            if(data.type==='message'){
                appendMessage(data.username,data.message,data.username===username);
            }else if(data.type==='users'){
                usersList.innerHTML='';
                data.users.forEach(u=>{
                    const li=document.createElement('li');
                    li.textContent=u;
                    usersList.appendChild(li);
                });
            }
        }catch{ appendMessage('System',text,false); }
    };
}

function appendMessage(user, text, isOwn=false){
    const div = document.createElement('div');
    div.classList.add('message');

    // Determine side properly
    if(isOwn) {
        div.classList.add('self');   // right
    } else {
        div.classList.add('other');  // left
    }

    const usernameDiv = document.createElement('div');
    usernameDiv.className = 'username';
    usernameDiv.textContent = user;

    const msgDiv = document.createElement('div');
    msgDiv.textContent = emojify(text);

    const timeDiv = document.createElement('div');
    timeDiv.className = 'time';
    const now = new Date();
    timeDiv.textContent = now.getHours().toString().padStart(2,'0') + ':' +
                        now.getMinutes().toString().padStart(2,'0');

    div.appendChild(usernameDiv);
    div.appendChild(msgDiv);
    div.appendChild(timeDiv);

    messagesDiv.appendChild(div);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

sendBtn.addEventListener('click',sendMessage);
input.addEventListener('keypress',e=>{if(e.key==='Enter')sendMessage();});

function sendMessage(){
    if(input.value.trim()==='')return;
    ws.send(JSON.stringify({type:'message',message:input.value}));
    input.value='';
}

function emojify(text){
    const emojis={':)':'😊',':(':'😢',':D':'😃','<3':'❤️'};
    for(let k in emojis) text=text.split(k).join(emojis[k]);
    return text;
}
