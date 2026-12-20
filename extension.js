const vscode = require('vscode');

/** @param {vscode.ExtensionContext} context */
function activate(context) {
    const provider = new PetViewProvider(context.extensionUri);

    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider('antigravityPet.view', provider, {
            webviewOptions: { retainContextWhenHidden: true }
        })
    );

    let idleTimer = null;
    const setPetState = (state, message, durationMs = 2500) => {
        provider.postState(state, message);
        clearTimeout(idleTimer);
        if (durationMs > 0) {
            idleTimer = setTimeout(() => {
                provider.postState('idle', 'Esperando...');
            }, durationMs);
        }
    };

    // Reacciona cuando el agente o tú editan archivos
    context.subscriptions.push(
        vscode.workspace.onDidChangeTextDocument((e) => {
            if (e.contentChanges.length > 0 && e.document.uri.scheme === 'file') {
                const fileName = e.document.fileName.split(/[\\/]/).pop();
                setPetState('typing', `Editando ${fileName}...`, 2200);
            }
        }),

        vscode.workspace.onDidSaveTextDocument((doc) => {
            const fileName = doc.fileName.split(/[\\/]/).pop();
            setPetState('done', `¡Guardado ${fileName}!`, 2000);
        })
    );

    // Reacciona cuando corre un comando en la terminal integrada
    if (vscode.window.onDidStartTerminalShellExecution) {
        context.subscriptions.push(
            vscode.window.onDidStartTerminalShellExecution(() => {
                setPetState('thinking', 'Ejecutando comando...', 4000);
            })
        );
    }

    context.subscriptions.push({
        dispose: () => clearTimeout(idleTimer)
    });
}

class PetViewProvider {
    constructor(extensionUri) {
        this._extensionUri = extensionUri;
        this._view = null;
    }

    resolveWebviewView(webviewView) {
        this._view = webviewView;
        const webview = webviewView.webview;

        webview.options = {
            enableScripts: true,
            localResourceRoots: [vscode.Uri.joinPath(this._extensionUri, 'cosas')]
        };

        // Cambia 'pet.gif' si tu archivo tiene otro nombre dentro de "cosas"
        const petUri = webview
            .asWebviewUri(vscode.Uri.joinPath(this._extensionUri, 'cosas', 'protogen.gif'))
            .toString();

        webview.html = this._getHtml(petUri);
    }

    postState(state, message) {
        if (this._view) {
            this._view.webview.postMessage({ state, message });
        }
    }

    _getHtml(petUri) {
        return /* html */ `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: var(--vscode-sideBar-background);
    color: var(--vscode-foreground);
    font-family: var(--vscode-font-family);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 220px;
    padding: 12px;
    user-select: none;
  }

  .bubble {
    background: var(--vscode-editorWidget-background);
    border: 1px solid var(--vscode-widget-border, #444);
    border-radius: 12px;
    padding: 5px 10px;
    font-size: 11px;
    margin-bottom: 10px;
    max-width: 100%;
    text-align: center;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .stage {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .pet-img {
    width: 140px;
    height: 140px;
    object-fit: contain;
    image-rendering: pixelated; /* Quítalo si tu GIF no es pixel art */
    cursor: pointer;
    transition: filter 0.2s ease, transform 0.2s ease;
  }

  .badge {
    position: absolute;
    top: -4px;
    right: -4px;
    font-size: 16px;
    pointer-events: none;
    animation: floatUp 1.4s ease-in-out infinite;
  }

  .state-idle .pet-img { opacity: 0.9; }
  .state-typing .pet-img { animation: typingBounce 0.25s ease-in-out infinite; }
  .state-thinking .pet-img {
    animation: tilt 1.2s ease-in-out infinite;
    filter: brightness(1.08);
  }
  .state-done .pet-img { animation: celebrate 0.45s ease-in-out 2; }

  @keyframes typingBounce {
    0%, 100% { transform: translateY(0) scale(1.03); }
    50% { transform: translateY(-4px) scale(1.05); }
  }
  @keyframes tilt {
    0%, 100% { transform: rotate(-4deg); }
    50% { transform: rotate(4deg); }
  }
  @keyframes celebrate {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-12px); }
  }
  @keyframes floatUp {
    0%, 100% { transform: translateY(0); opacity: 0.7; }
    50% { transform: translateY(-6px); opacity: 1; }
  }
</style>
</head>
<body class="state-idle">
  <div class="bubble" id="bubble">Esperando...</div>
  <div class="stage">
    <span class="badge" id="badge">💤</span>
    <img class="pet-img" id="pet" src="${petUri}" alt="Mi mascota" />
  </div>

  <script>
    const pet = document.getElementById('pet');
    const bubble = document.getElementById('bubble');
    const badge = document.getElementById('badge');

    const BADGES = {
      idle: '💤',
      typing: '⌨️',
      thinking: '💭',
      done: '✨'
    };

    function setState(state, message) {
      const next = BADGES[state] ? state : 'idle';
      document.body.className = 'state-' + next;
      badge.textContent = BADGES[next];
      if (message) bubble.textContent = message;
    }

    window.addEventListener('message', (event) => {
      const { state, message } = event.data;
      setState(state || 'idle', message || '');
    });

    pet.addEventListener('click', () => {
      setState('done', '¡Vamos a programar!');
      setTimeout(() => setState('idle', 'Esperando...'), 1800);
    });
  </script>
</body>
</html>`;
    }
}

function deactivate() { }

module.exports = { activate, deactivate };