const { app, shell, dialog, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const { fork } = require('child_process');
const http = require('http');
const { pathToFileURL } = require('url');

let serverProcess;
let tray = null;
let isBrowserOpened = false; 
const isProd = app.isPackaged;

function createTray() {
  const icon = nativeImage.createEmpty(); 
  tray = new Tray(icon);
  
  const contextMenu = Menu.buildFromTemplate([
    { label: 'Cover Image Finder 실행 중', enabled: false },
    { type: 'separator' },
    { label: '브라우저에서 열기', click: () => shell.openExternal('http://localhost:3000') },
    { type: 'separator' },
    { label: '종료', click: () => {
        app.quit();
      } 
    }
  ]);

  tray.setToolTip('Cover Image Finder Server');
  tray.setContextMenu(contextMenu);
}

function startServer() {
  try {
    createTray();

    const baseDir = app.getAppPath();
    const serverPath = path.join(baseDir, 'server.js');

    let serverLogs = '';

    serverProcess = fork(
      serverPath,
      [],
      {
        silent: true,
        env: { 
          ...process.env, 
          NODE_ENV: isProd ? 'production' : 'development',
          PORT: '3000'
        }
      }
    );

    if (serverProcess.stdout) {
      serverProcess.stdout.on('data', (data) => {
        const str = data.toString();
        serverLogs += str;
        console.log(`Server: ${str}`);
      });
    }

    if (serverProcess.stderr) {
      serverProcess.stderr.on('data', (data) => {
        const str = data.toString();
        serverLogs += str;
        console.error(`Server Error: ${str}`);
      });
    }

    serverProcess.on('error', (err) => {
      dialog.showErrorBox('Server Process Error', `서버 프로세스 시작 실패: ${err.message}`);
    });

    serverProcess.on('exit', (code) => {
      if (code !== 0 && code !== null) {
        const errorMessage = serverLogs || '알 수 없는 오류로 서버가 종료되었습니다.';
        dialog.showErrorBox('Server Exit', `서버가 예기치 않게 종료되었습니다 (코드: ${code}).\n\n로그:\n${errorMessage}`);
      }
    });

    const serverUrl = 'http://localhost:3000';
    const healthCheckUrl = `${serverUrl}/api/health`;

    let retryCount = 0;
    const maxRetries = 60; // Increase timeout to 60 seconds

    const checkServerReady = () => {
      if (isBrowserOpened) return; // Stop if already opened

      const request = http.get(healthCheckUrl, (res) => {
        if (res.statusCode === 200) {
          if (!isBrowserOpened) {
            isBrowserOpened = true;
            console.log('Server is ready, opening browser...');
            shell.openExternal(serverUrl);
          }
        } else {
          retryNext();
        }
      });

      request.on('error', () => {
        retryNext();
      });

      request.setTimeout(2000, () => {
        request.destroy();
        retryNext();
      });
    };

    const retryNext = () => {
      if (isBrowserOpened) return; // Stop polling if already opened

      if (retryCount < maxRetries) {
        retryCount++;
        setTimeout(checkServerReady, 1000);
      } else {
        if (!isBrowserOpened) {
          dialog.showErrorBox('Server Timeout', '서버 시작 시간이 초과되었습니다. 다시 실행해 보세요.');
        }
      }
    };

    // Start polling
    setTimeout(checkServerReady, 2000);

  } catch (err) {
    dialog.showErrorBox('Startup Error', `치명적 오류 발생: ${err.message}`);
  }
}

app.whenReady().then(() => {
  startServer();
});

app.on('window-all-closed', (e) => {
  e.preventDefault();
});

app.on('before-quit', () => {
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }
});
