import { rank } from './rank';
import express from 'express';
import * as path from 'path';

const app = express();
app.post('/api/rank', express.json({ limit: '128kb' }), (req, res) => {
  const ids = rank(req.body?.items, req.body?.history);
  if (!ids) {
    res.status(400).json({ error: 'Invalid ranking input' });
    return;
  }
  res.json({ ids });
});

app.use('/assets', express.static(path.join(__dirname, 'assets')));

app.get('/api', (req, res) => {
  res.send({ message: 'Welcome to recommendation-service!' });
});

const port = process.env.PORT || 6007;
const server = app.listen(port, () => {
  console.log(`Listening at http://localhost:${port}/api`);
});
server.on('error', console.error);
