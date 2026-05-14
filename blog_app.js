const express = require("express");
const sqlite3 = require("sqlite3").verbose();
const bodyParser = require("body-parser");

const app = express();
app.use(bodyParser.json());

// DB
const db = new sqlite3.Database(":memory:");

db.serialize(() => {
  db.run(`CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    username TEXT,
    password TEXT
  )`);

  db.run(`CREATE TABLE posts (
    id INTEGER PRIMARY KEY,
    userId INTEGER,
    title TEXT,
    content TEXT
  )`);

  db.run(`CREATE TABLE comments (
    id INTEGER PRIMARY KEY,
    postId INTEGER,
    userId INTEGER,
    text TEXT
  )`);
});

// AUTH
app.post("/register", (req, res) => {
  const { username, password } = req.body;
  db.run(`INSERT INTO users (username,password) VALUES (?,?)`, [
    username,
    password,
  ]);
  res.send("Registered");
});

app.post("/login", (req, res) => {
  const { username, password } = req.body;
  db.get(
    `SELECT * FROM users WHERE username=? AND password=?`,
    [username, password],
    (err, user) => {
      if (user) res.json(user);
      else res.status(401).send("Invalid");
    }
  );
});

// POSTS
app.get("/posts", (req, res) => {
  db.all(`SELECT * FROM posts`, (err, rows) => res.json(rows));
});

app.post("/posts", (req, res) => {
  const { userId, title, content } = req.body;
  db.run(
    `INSERT INTO posts (userId,title,content) VALUES (?,?,?)`,
    [userId, title, content]
  );
  res.send("Post created");
});

app.put("/posts/:id", (req, res) => {
  const { title, content } = req.body;
  db.run(
    `UPDATE posts SET title=?, content=? WHERE id=?`,
    [title, content, req.params.id]
  );
  res.send("Updated");
});

app.delete("/posts/:id", (req, res) => {
  db.run(`DELETE FROM posts WHERE id=?`, [req.params.id]);
  res.send("Deleted");
});

// COMMENTS
app.get("/comments/:postId", (req, res) => {
  db.all(
    `SELECT * FROM comments WHERE postId=?`,
    [req.params.postId],
    (err, rows) => res.json(rows)
  );
});

app.post("/comments", (req, res) => {
  const { postId, userId, text } = req.body;
  db.run(
    `INSERT INTO comments (postId,userId,text) VALUES (?,?,?)`,
    [postId, userId, text]
  );
  res.send("Comment added");
});

// FRONTEND
app.get("/", (req, res) => {
  res.send(`
  <html>
  <body style="font-family:Arial;max-width:700px;margin:auto">

  <h2>Register / Login</h2>
  <input id="user" placeholder="username"><br>
  <input id="pass" placeholder="password"><br>
  <button onclick="register()">Register</button>
  <button onclick="login()">Login</button>

  <div id="app" style="display:none">
    <h2>Create Post</h2>
    <input id="title" placeholder="title"><br>
    <textarea id="content" placeholder="content"></textarea><br>
    <button onclick="createPost()">Post</button>

    <h2>All Posts</h2>
    <div id="posts"></div>
  </div>

<script>
let currentUser = null;

async function register(){
  await fetch('/register',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
      username:user.value,
      password:pass.value
    })
  });
  alert("Registered");
}

async function login(){
  let res = await fetch('/login',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
      username:user.value,
      password:pass.value
    })
  });

  if(res.ok){
    currentUser = await res.json();
    document.getElementById('app').style.display='block';
    loadPosts();
  } else alert("Login failed");
}

async function createPost(){
  await fetch('/posts',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
      userId:currentUser.id,
      title:title.value,
      content:content.value
    })
  });
  loadPosts();
}

async function loadPosts(){
  let res = await fetch('/posts');
  let posts = await res.json();

  let html="";
  for(let p of posts){
    html += \`
      <div style="border:1px solid #ccc;margin:10px;padding:10px">
        <h3>\${p.title}</h3>
        <p>\${p.content}</p>

        <button onclick="deletePost(\${p.id})">Delete</button>

        <h4>Comments</h4>
        <div id="c_\${p.id}"></div>

        <input id="ci_\${p.id}" placeholder="comment">
        <button onclick="addComment(\${p.id})">Add</button>
      </div>\`;

    loadComments(p.id);
  }

  document.getElementById("posts").innerHTML = html;
}

async function deletePost(id){
  await fetch('/posts/'+id,{method:'DELETE'});
  loadPosts();
}

async function loadComments(postId){
  let res = await fetch('/comments/'+postId);
  let comments = await res.json();

  let html="";
  comments.forEach(c=>{
    html += \`<div>💬 \${c.text}</div>\`;
  });

  setTimeout(()=>{
    let el = document.getElementById("c_"+postId);
    if(el) el.innerHTML = html;
  },100);
}

async function addComment(postId){
  let text = document.getElementById("ci_"+postId).value;

  await fetch('/comments',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
      postId,
      userId:currentUser.id,
      text
    })
  });

  loadComments(postId);
}
</script>

  </body>
  </html>
  `);
});

// START
app.listen(3000, () => console.log("Server running on http://localhost:3000"));