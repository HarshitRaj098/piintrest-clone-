const http = require('http');
const fs = require('fs');
const path = require('path');
const { parse } = require('querystring');

// In-memory data
let images = []; // { filename, likes, comments }

// Ensure the uploads directory exists
if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');

const renderHTML = () => {
  let imgSection = images.map((img, idx) => `
    <div style="margin-bottom:2em;border:1px solid #ccc">
      <img src="/uploads/${img.filename}" style="max-width:400px"/><br/>
      <form method="POST" action="/like?img=${img.filename}">
        <button type="submit">Like (${img.likes})</button>
      </form>
      <form method="POST" action="/comment?img=${img.filename}">
        <input name="text" placeholder="Add comment" required/>
        <button type="submit">Post</button>
      </form>
      <div>
        ${img.comments.map(c => `<div style="margin-left:1em">&#8226; ${c}</div>`).join('')}
      </div>
    </div>
  `).join('');

  return `
  <h2>Simple Image Wall (No Login, Just Upload/Likes/Comments)</h2>
  <form method="POST" action="/upload" enctype="multipart/form-data">
    <input type="file" name="image" required>
    <button type="submit">Upload</button>
  </form>
  <hr/>
  ${imgSection}
  `;
};

// Parse multipart form for image upload
function parseMultipartForm(req, field, callback) {
  let data = '';
  req.setEncoding('binary');
  req.on('data', chunk => data += chunk);
  req.on('end', () => {
    // quick & dirty extraction:
    let match = data.match(/filename="(.+)"/);
    if (!match) return callback('No file found');
    let filename = Date.now() + '-' + match[1].replace(/[^\w\-.]/g, '');
    let binaryData = data.split('\r\n\r\n')[1].split('\r\n------')[0];
    fs.writeFileSync(path.join('uploads', filename), binaryData, 'binary');
    callback(null, filename);
  });
}

const server = http.createServer((req, res) => {
  if (req.url === '/' && req.method === 'GET') {
    // Render main HTML
    res.writeHead(200, {'Content-Type': 'text/html'});
    res.end(renderHTML());
  }
  else if (req.url === '/upload' && req.method === 'POST') {
    parseMultipartForm(req, 'image', (err, filename) => {
      if (err) return res.end("Upload failed: " + err);
      images.unshift({ filename, likes: 0, comments: [] });
      res.writeHead(302, { 'Location': '/' });
      res.end();
    });
  }
  else if (req.url.startsWith('/like') && req.method === 'POST') {
    let imgName = req.url.split('img=')[1];
    let img = images.find(i => i.filename === imgName);
    if (img) img.likes += 1;
    res.writeHead(302, { 'Location': '/' });
    res.end();
  }
  else if (req.url.startsWith('/comment') && req.method === 'POST') {
    let imgName = req.url.split('img=')[1];
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      let comment = parse(body).text;
      let img = images.find(i => i.filename === imgName);
      if (img && comment) img.comments.push(comment);
      res.writeHead(302, { 'Location': '/' });
      res.end();
    });
  }
  else if (req.url.startsWith('/uploads/')) {
    let file = path.join('.', req.url);
    if (fs.existsSync(file)) {
      res.writeHead(200, { 'Content-Type': 'image/*' });
      fs.createReadStream(file).pipe(res);
    } else {
      res.writeHead(404); res.end('Not found');
    }
  } else {
    res.writeHead(404); res.end('Not found');
  }
});

server.listen(8080, () => console.log('Open http://localhost:8080'));

