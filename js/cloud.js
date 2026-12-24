/* =========================================================================
 * CrediControl — Autenticação Google (Firebase Auth) + Sync Cloud Firestore
 * Projeto Firebase: agiota-498223
 * Offline-first: localStorage como cache rápido + Firestore em tempo real
 * ========================================================================= */

window.CrediCloud = (function () {
  const FIREBASE_CONFIG = {
    apiKey: 'AIzaSyA_ma8G9WcCwqM4ku9MVqSQ39eO1hMI_2g',
    authDomain: 'agiota-498223.firebaseapp.com',
    projectId: 'agiota-498223',
    storageBucket: 'agiota-498223.firebasestorage.app',
    messagingSenderId: '981447075801',
    appId: '1:981447075801:android:149fd0ad9e1d8354155bc8'
  };

  let auth = null;
  let db = null;
  let currentUser = null;
  let status = 'disconnected'; // disconnected | syncing | synced | offline | error
  let lastSyncedAt = null;
  let lastError = null;
  let unsubscribeSnapshot = null;
  let pushTimer = null;
  let isApplyingRemote = false;
  const listeners = new Set();

  function emit() {
    const snap = getState();
    listeners.forEach((fn) => {
      try { fn(snap); } catch (e) { console.error(e); }
    });
  }

  function setStatus(next, errMsg = null) {
    status = next;
    lastError = errMsg;
    emit();
  }

  function getState() {
    return {
      user: currentUser
        ? {
            uid: currentUser.uid,
            email: currentUser.email || '',
            displayName: currentUser.displayName || (currentUser.email || 'Usuário').split('@')[0],
            photoURL: currentUser.photoURL || ''
          }
        : null,
      status,
      lastSyncedAt,
      lastError,
      isAvailable: Boolean(window.firebase && auth && db)
    };
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function mapAuthError(err) {
    const code = err?.code || '';
    if (code === 'auth/unauthorized-domain') {
      const host = location.hostname || 'este domínio';
      return `Domínio "${host}" ainda não autorizado no Firebase Console (Authentication → Settings → Authorized domains).`;
    }
    if (code === 'auth/popup-closed-by-user') return 'Login cancelado pelo usuário.';
    if (code === 'auth/popup-blocked') return 'Pop-up bloqueado pelo navegador. Redirecionando...';
    if (code === 'auth/network-request-failed') return 'Sem conexão com a internet.';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'E-mail ou senha inválidos.';
    }
    if (code === 'auth/email-already-in-use') return 'Este e-mail já possui conta. Faça login.';
    if (code === 'auth/weak-password') return 'A senha precisa ter pelo menos 6 caracteres.';
    return err?.message || 'Erro ao autenticar com o Firebase.';
  }

  function buildCloudPayload() {
    const local = CrediStorage.getState();
    // Garante que anexos enormes em base64 não ultrapassem o limite de 1MB do documento Firestore
    const safeDocs = (local.documentos || []).map((d) => {
      if (d.uri && d.uri.length > 180000) {
        return { ...d, uri: '' };
      }
      return d;
    });
    const dataObj = {
      version: local.version || 1,
      updatedAt: local.updatedAt || Date.now(),
      settings: local.settings,
      nextId: local.nextId,
      clientes: local.clientes,
      emprestimos: local.emprestimos,
      pagamentos: local.pagamentos,
      atividades: local.atividades,
      documentos: safeDocs,
      notificacoesLidas: local.notificacoesLidas
    };
    return {
      email: currentUser?.email || local.session?.user?.email || 'usuario@credicontrol.app',
      displayName: currentUser?.displayName || local.session?.user?.name || 'Usuário',
      updatedAt: dataObj.updatedAt,
      lastSyncAt: Date.now(),
      credicontrolData: JSON.stringify(dataObj)
    };
  }

  async function pushNow() {
    if (!currentUser || !db) return false;
    if (!navigator.onLine) {
      setStatus('offline');
      return false;
    }
    try {
      setStatus('syncing');
      const payload = buildCloudPayload();
      await db.collection('users').doc(currentUser.uid).set(payload, { merge: true });
      lastSyncedAt = Date.now();
      setStatus('synced');
      return true;
    } catch (err) {
      console.error('CrediCloud push error:', err);
      setStatus('error', err?.message || 'Falha ao enviar para nuvem');
      return false;
    }
  }

  function schedulePush() {
    if (!currentUser || !db || isApplyingRemote) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => {
      pushNow();
    }, 1100);
  }

  function stopRealtimeListener() {
    if (unsubscribeSnapshot) {
      try { unsubscribeSnapshot(); } catch {}
      unsubscribeSnapshot = null;
    }
  }

  function applyRemoteDoc(docData) {
    if (!docData || !docData.credicontrolData) return false;
    let remoteData = null;
    try {
      remoteData = JSON.parse(docData.credicontrolData);
    } catch (err) {
      console.error('Erro ao parsear credicontrolData remoto:', err);
      return false;
    }

    const local = CrediStorage.getState();
    const remoteTs = Number(remoteData.updatedAt || docData.updatedAt || 0);
    const localTs = Number(local.updatedAt || 0);
    const remoteHasRecords = (remoteData.clientes?.length || 0) > 0 || (remoteData.emprestimos?.length || 0) > 0;
    const localHasRecords = (local.clientes?.length || 0) > 0 || (local.emprestimos?.length || 0) > 0;

    // Se nuvem está vazia mas local tem dados (ex: 1º login com backup local), sobe o local
    if (!remoteHasRecords && localHasRecords) {
      pushNow();
      return false;
    }

    // Se remoto é mais recente ou local está vazio, aplica remoto
    if (remoteTs > localTs || (!localHasRecords && remoteHasRecords)) {
      isApplyingRemote = true;
      try {
        CrediStorage.applyCloudState(remoteData, {
          name: currentUser.displayName || docData.displayName || local.session.user.name,
          email: currentUser.email || docData.email || local.session.user.email,
          photoURL: currentUser.photoURL || ''
        });
        lastSyncedAt = Date.now();
        setStatus('synced');
      } finally {
        isApplyingRemote = false;
      }
      if (window.CrediApp && typeof CrediApp.rerender === 'function') {
        CrediApp.rerender();
      }
      return true;
    }

    // Se local é mais recente, envia para nuvem
    if (localTs > remoteTs) {
      pushNow();
    } else {
      lastSyncedAt = Date.now();
      setStatus('synced');
    }
    return false;
  }

  async function startRealtimeSync(user) {
    stopRealtimeListener();
    if (!user || !db) return;

    setStatus('syncing');
    const docRef = db.collection('users').doc(user.uid);

    // Pull inicial
    try {
      const snap = await docRef.get();
      if (snap.exists && snap.data()?.credicontrolData) {
        applyRemoteDoc(snap.data());
      } else {
        // Primeiro login nessa conta: cria documento com os dados atuais do dispositivo
        await pushNow();
      }
    } catch (err) {
      console.error('Erro no pull inicial:', err);
      setStatus(navigator.onLine ? 'error' : 'offline', err?.message || 'Erro ao sincronizar');
    }

    // Listener em tempo real entre dispositivos
    unsubscribeSnapshot = docRef.onSnapshot(
      (snap) => {
        if (snap.metadata && snap.metadata.hasPendingWrites) return;
        if (snap.exists && snap.data()?.credicontrolData) {
          applyRemoteDoc(snap.data());
        }
      },
      (err) => {
        console.error('Erro no snapshot listener:', err);
        setStatus(navigator.onLine ? 'error' : 'offline', err?.message || 'Erro de sincronização');
      }
    );
  }

  async function signInWithGoogle() {
    if (!auth) {
      throw new Error('Firebase SDK não carregou. Verifique sua conexão com a internet.');
    }
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      const res = await auth.signInWithPopup(provider);
      return res.user;
    } catch (err) {
      if (err?.code === 'auth/popup-blocked') {
        await auth.signInWithRedirect(provider);
        return null;
      }
      throw new Error(mapAuthError(err));
    }
  }

  async function signInWithEmail(email, password) {
    if (!auth) throw new Error('Firebase SDK não disponível offline.');
    try {
      const res = await auth.signInWithEmailAndPassword(email, password);
      return res.user;
    } catch (err) {
      throw new Error(mapAuthError(err));
    }
  }

  async function registerWithEmail(email, password, displayName) {
    if (!auth) throw new Error('Firebase SDK não disponível offline.');
    try {
      const res = await auth.createUserWithEmailAndPassword(email, password);
      if (displayName && res.user) {
        await res.user.updateProfile({ displayName });
      }
      return res.user;
    } catch (err) {
      throw new Error(mapAuthError(err));
    }
  }

  async function signOut() {
    stopRealtimeListener();
    clearTimeout(pushTimer);
    currentUser = null;
    setStatus('disconnected');
    if (auth) {
      try { await auth.signOut(); } catch {}
    }
  }

  function init() {
    if (!window.firebase) {
      setStatus(navigator.onLine ? 'disconnected' : 'offline');
      return;
    }
    try {
      if (!firebase.apps.length) {
        firebase.initializeApp(FIREBASE_CONFIG);
      }
      auth = firebase.auth();
      db = firebase.firestore();
    } catch (err) {
      console.error('Erro ao inicializar Firebase:', err);
      setStatus('error', err?.message);
      return;
    }

    // Escuta mudanças no localStorage (CrediStorage) para auto-push
    CrediStorage.subscribe(() => {
      if (!isApplyingRemote && currentUser) {
        schedulePush();
      }
    });

    window.addEventListener('online', () => {
      if (currentUser) pushNow();
    });
    window.addEventListener('offline', () => {
      if (currentUser) setStatus('offline');
    });

    // Trata retorno de signInWithRedirect (se usado em mobile)
    auth.getRedirectResult().catch((err) => {
      if (err && err.code) {
        console.warn('Redirect auth error:', err);
        if (window.CrediUI) CrediUI.toast(mapAuthError(err));
      }
    });

    auth.onAuthStateChanged((user) => {
      currentUser = user;
      if (user) {
        CrediStorage.login({
          email: user.email || '',
          name: user.displayName || (user.email || 'Usuário').split('@')[0],
          photoURL: user.photoURL || '',
          provider: 'firebase'
        });
        startRealtimeSync(user);
        if (window.CrediApp && typeof CrediApp.onAuthLoggedIn === 'function') {
          CrediApp.onAuthLoggedIn();
        }
      } else {
        stopRealtimeListener();
        setStatus('disconnected');
      }
      emit();
    });
  }

  return {
    init,
    getState,
    subscribe,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    signOut,
    pushNow
  };
})();
