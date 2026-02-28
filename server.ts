import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fetch from 'node-fetch'; // For fetching images from external URLs

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  console.log('Server starting...');
  const app = express();
  const PORT = process.env.PORT || 3000;

  console.log(`Environment: ${process.env.NODE_ENV}`);
  console.log(`Port: ${PORT}`);
  console.log(`Working Directory: ${process.cwd()}`);
  console.log(`__dirname: ${__dirname}`);

  // API routes FIRST
  app.get('/api/health', (req, res) => {
    console.log('Health check requested');
    res.json({ status: 'ok' });
  });

  // Image download proxy endpoint
  app.get('/api/download-image', async (req, res) => {
    const imageUrl = req.query.url as string;

    if (!imageUrl) {
      return res.status(400).send('Image URL is required.');
    }

    try {
      const response = await fetch(imageUrl, {
        redirect: 'manual', // Do not follow redirects
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
      });

      // If it's a redirect (301, 302, etc.), we treat it as not found based on user request
      if (response.status >= 300 && response.status < 400) {
        return res.status(404).send('Redirects are not allowed.');
      }

      if (!response.ok) {
        return res.status(response.status).send(`Failed to fetch image: ${response.statusText}`);
      }

      // Set appropriate headers for image download
      res.setHeader('Content-Type', response.headers.get('content-type') || 'application/octet-stream');
      
      try {
        const urlParts = new URL(imageUrl);
        const filename = path.basename(urlParts.pathname) || 'image.jpg';
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      } catch (e) {
        res.setHeader('Content-Disposition', 'attachment; filename="image.jpg"');
      }

      if (response.body) {
        response.body.pipe(res);
      } else {
        res.status(500).send('Empty response body from image source.');
      }
    } catch (error) {
      console.error('Error proxying image download:', error);
      res.status(500).send('Failed to download image through proxy.');
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // In production, serve static files from the 'dist' directory
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
