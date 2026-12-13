import { FIREBASE_CONFIG, isFirebaseConfigured } from './firebase-config.js';

const LOCAL_INDEX_KEY = 'cartoon_studio_projects_v1';
const SDK = 'https://www.gstatic.com/firebasejs/13.5.0/';

export class ProjectStorage {
  constructor() {
    this.mode = 'local';
    this.db = null;
    this.auth = null;
    this.user = null;
    this.authApi = null;
    this.firestoreApi = null;
  }

  async init() {
    if (!isFirebaseConfigured()) return this.mode;
    try {
      const [{ initializeApp }, authApi, firestoreApi] = await Promise.all([
        import(`${SDK}firebase-app.js`),
        import(`${SDK}firebase-auth.js`),
        import(`${SDK}firebase-firestore.js`)
      ]);
      const app = initializeApp(FIREBASE_CONFIG);
      this.authApi = authApi;
      this.firestoreApi = firestoreApi;
      this.auth = authApi.getAuth(app);
      this.db = firestoreApi.getFirestore(app);
      this.mode = 'firebase';
      // Personal mode: sign in anonymously in the background; no login/logout UI.
      this.user = await new Promise((resolve, reject) => {
        const unsubscribe = authApi.onAuthStateChanged(this.auth, (user) => {
          unsubscribe();
          if (user) resolve(user);
          else authApi.signInAnonymously(this.auth).then((credential) => resolve(credential.user)).catch(reject);
        });
      });
    } catch (err) {
      console.error('Firebase initialization failed:', err);
      this.mode = 'local';
    }
    return this.mode;
  }

  createEmptyProjectData(name = 'Proyek Baru') {
    const now = Date.now();
    return {
      id: 'proj_' + now.toString(36), name: name.trim() || 'Proyek Baru', updatedAt: now,
      entities: [],
      shots: [{ caption: '', duration: 3, bg: '#1b2436', camStart: [0, 2.2, 5.5], camEnd: [0, 2.2, 5.5], camTarget: [0, 1, 0], ease: 'easeInOutCubic', shake: 0, states: {} }]
    };
  }

  _readLocalMap() {
    try { return JSON.parse(localStorage.getItem(LOCAL_INDEX_KEY) || '{}'); }
    catch { return {}; }
  }
  _writeLocalMap(map) { localStorage.setItem(LOCAL_INDEX_KEY, JSON.stringify(map)); }
  _assertSignedIn() {
    if (this.mode === 'firebase' && !this.user) throw new Error('Firebase belum membuat sesi lokal. Muat ulang aplikasi dan coba lagi.');
  }
  _projectsCollection() {
    return this.firestoreApi.collection(this.db, 'users', this.user.uid, 'projects');
  }

  async listProjects() {
    if (this.mode === 'firebase') {
      this._assertSignedIn();
      const q = this.firestoreApi.query(this._projectsCollection(), this.firestoreApi.orderBy('updatedAt', 'desc'));
      const snap = await this.firestoreApi.getDocs(q);
      return snap.docs.map((d) => d.data());
    }
    return Object.values(this._readLocalMap()).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async getProject(projectId) {
    if (this.mode === 'firebase') {
      this._assertSignedIn();
      const ref = this.firestoreApi.doc(this.db, 'users', this.user.uid, 'projects', projectId);
      const snap = await this.firestoreApi.getDoc(ref);
      return snap.exists() ? snap.data() : null;
    }
    return this._readLocalMap()[projectId] || null;
  }

  async saveProject(projectData) {
    projectData.updatedAt = Date.now();
    if (this.mode === 'firebase') {
      this._assertSignedIn();
      const ref = this.firestoreApi.doc(this.db, 'users', this.user.uid, 'projects', projectData.id);
      await this.firestoreApi.setDoc(ref, projectData);
      return projectData;
    }
    const map = this._readLocalMap(); map[projectData.id] = projectData; this._writeLocalMap(map);
    return projectData;
  }

  async deleteProject(projectId) {
    if (this.mode === 'firebase') {
      this._assertSignedIn();
      await this.firestoreApi.deleteDoc(this.firestoreApi.doc(this.db, 'users', this.user.uid, 'projects', projectId));
      return;
    }
    const map = this._readLocalMap(); delete map[projectId]; this._writeLocalMap(map);
  }
}
