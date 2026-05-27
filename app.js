// ═══════════════════════════════════════════
// FONDO SOLIDARIO FAMILIAR — APP.JS v3
// ═══════════════════════════════════════════

// ── DATOS BASE ──
const MIEMBROS = [
  { id: 1, nombre: "Martha Pabón",        rol: "Presidenta",  iniciales: "MP", color: "#0F1F3D" },
  { id: 2, nombre: "Maria Eugenia Pabón", rol: "Tesorera",    iniciales: "ME", color: "#DC2626" },
  { id: 3, nombre: "Pastora Pabón",       rol: "Fiscal",      iniciales: "PP", color: "#2563EB" },
  { id: 4, nombre: "Karina Rincón",       rol: "Secretaria",  iniciales: "KR", color: "#059669" }
];

// Roles con permisos para editar cargos de otros usuarios
const ROLES_ADMIN = ['Admin','Presidenta','Secretaria','Tesorera','Fiscal'];

let USUARIOS = [
  { user: "martha",  pass: "fsf2025",  miembroId: 1, admin: true,  nombre: "Martha Pabón",        rol: "Presidenta", color: "#0F1F3D", estado: "activo" },
  { user: "maria",   pass: "fsf2025",  miembroId: 2, admin: true,  nombre: "Maria Eugenia Pabón", rol: "Tesorera",   color: "#DC2626", estado: "activo" },
  { user: "pastora", pass: "fsf2025",  miembroId: 3, admin: false, nombre: "Pastora Pabón",       rol: "Fiscal",     color: "#2563EB", estado: "activo" },
  { user: "karina",  pass: "fsf2025",  miembroId: 4, admin: false, nombre: "Karina Rincón",       rol: "Secretaria", color: "#059669", estado: "activo" },
  { user: "admin",   pass: "admin123", miembroId: 1, admin: true,  nombre: "Administrador",       rol: "Admin",      color: "#DC2626", estado: "activo" }
];

const MESES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];

// ── ESTADO GLOBAL ──
let currentUser = null;
let DB = {};
let selectedAvatarColor = '#0F1F3D';
let _fotoActiva = null;
const uploadedFiles = {};

// ── PERSISTENCIA ──
function loadDB() {
  try {
    const saved = localStorage.getItem('fsf_db_v3');
    DB = saved ? JSON.parse(saved) : { aportes:[], onces:[], prestamos:[], pagos:[] };
    if (!saved) { seedDemo(); saveDB(); }
    // Fix: corregir valor de onces demo de 10.000 a 15.000 si aún tienen el valor viejo
    let fixedOnces = false;
    DB.onces.forEach(o => { if (o.valor === 10000) { o.valor = 15000; fixedOnces = true; } });
    if (fixedOnces) saveDB();
    const savedUsers = localStorage.getItem('fsf_usuarios_v3');
    if (savedUsers) USUARIOS = JSON.parse(savedUsers);
  } catch(e) { DB = { aportes:[], onces:[], prestamos:[], pagos:[] }; }
}

function saveDB() { localStorage.setItem('fsf_db_v3', JSON.stringify(DB)); }
function saveUsers() { localStorage.setItem('fsf_usuarios_v3', JSON.stringify(USUARIOS)); }

function seedDemo() {
  let apId = 1;
  [2024, 2025].forEach(año => {
    const mesMax = año === 2024 ? 12 : 5;
    for (let m = 0; m < mesMax; m++) {
      MIEMBROS.forEach(mem => {
        DB.aportes.push({ id: apId++, miembroId: mem.id, mes: MESES[m], año, valor: 50000, obs: "", fecha: `${año}-${String(m+1).padStart(2,'0')}-05` });
      });
    }
  });
  let ocId = 1;
  for (let m = 0; m < 5; m++) {
    MIEMBROS.forEach(mem => {
      if (!(mem.id === 3 && m === 3)) {
        DB.onces.push({ id: ocId++, miembroId: mem.id, mes: MESES[m], año: 2025, valor: 15000, obs: "", fecha: `2025-${String(m+1).padStart(2,'0')}-10` });
      }
    });
  }
  DB.prestamos = [
    { id: 1, miembroId: 2, fecha: "2024-03-01", monto: 300000, tasa: 2, cuotas: 12, estado: "pagado", obs: "Gastos personales" },
    { id: 2, miembroId: 4, fecha: "2025-01-15", monto: 500000, tasa: 2, cuotas: 10, estado: "activo",  obs: "Educación" }
  ];
  DB.pagos = [
    { id: 1, prestamoId: 2, fecha: "2025-02-15", capital: 43000, interes: 10000, total: 53000, obs: "Cuota 1" },
    { id: 2, prestamoId: 2, fecha: "2025-03-15", capital: 44000, interes: 9140,  total: 53140, obs: "Cuota 2" },
    { id: 3, prestamoId: 2, fecha: "2025-04-15", capital: 45000, interes: 8260,  total: 53260, obs: "Cuota 3" },
    { id: 4, prestamoId: 2, fecha: "2025-05-15", capital: 46000, interes: 7360,  total: 53360, obs: "Cuota 4" }
  ];
}

// ── UTILIDADES ──
function fmt(n) { return new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',minimumFractionDigits:0}).format(n||0); }
function getMiembro(id) { return MIEMBROS.find(m => m.id === id); }
function nextId(arr) { return arr.length ? Math.max(...arr.map(x=>x.id))+1 : 1; }
function getMes() { return MESES[new Date().getMonth()]; }
function getAño() { return new Date().getFullYear(); }
function formatFecha(f) {
  if (!f) return '';
  try { return new Date(f+'T12:00:00').toLocaleDateString('es-CO',{year:'numeric',month:'short',day:'numeric'}); }
  catch { return f; }
}
function isAdmin() { return currentUser && (currentUser.admin || ROLES_ADMIN.includes(currentUser.rol)); }
function canEditRoles() { return isAdmin(); }

function toast(msg, type='success') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast show ${type}`;
  setTimeout(()=>el.className='toast', 3400);
}

// ── ANFITRIÓN DE ONCES (rotación por mes) ──
function getAnfitrion(mes, año) {
  // Orden fijo de MIEMBROS, rotación por (mes-1 + año*12) % total
  const total = MIEMBROS.length;
  const mesIdx = MESES.indexOf(mes);
  if (mesIdx < 0) return MIEMBROS[0];
  const idx = (mesIdx + (año - 2022) * 12) % total;
  return MIEMBROS[Math.abs(idx) % total];
}

function getAnfitrionMesActual() {
  return getAnfitrion(getMes(), getAño());
}

// ── LOGIN ──
function switchTab(tab, btn) {
  document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
  document.querySelectorAll('.tab-pane').forEach(p=>p.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('tab-'+tab).classList.add('active');
}

function doLogin() {
  const u = document.getElementById('lu').value.trim().toLowerCase();
  const p = document.getElementById('lp').value;
  const usr = USUARIOS.find(x => x.user===u && x.pass===p);
  const err = document.getElementById('login-err');
  if (!usr) { err.style.display='block'; return; }
  if (usr.estado === 'inactivo') { err.style.display='block'; err.textContent='⛔ Tu cuenta está inactiva. Contacta al administrador.'; return; }
  err.style.display='none';
  currentUser = usr;
  document.getElementById('pg-login').style.display = 'none';
  document.getElementById('pg-app').style.display = 'block';
  initApp();
}

function togglePass() {
  const inp = document.getElementById('lp');
  inp.type = inp.type==='password' ? 'text' : 'password';
}

function doRegister() {
  const nombre = document.getElementById('rn').value.trim();
  const user   = document.getElementById('ru').value.trim().toLowerCase();
  const pass   = document.getElementById('rp').value;
  if (!nombre||!user||pass.length<6) { toast('Completa todos los campos (contraseña mínimo 6 caracteres)','error'); return; }
  if (USUARIOS.find(u=>u.user===user)) { toast('Ese usuario ya existe','error'); return; }
  USUARIOS.push({ user, pass, miembroId:1, admin:false, nombre, rol:'Miembro', color:'#7C3AED', estado:'activo' });
  saveUsers();
  toast('Cuenta creada. Ya puedes iniciar sesión ✓');
  switchTab('login', document.querySelector('.tab-btn'));
}

function doLogout() {
  stopMsgPoller();
  _notifList = [];
  currentUser = null;
  document.getElementById('pg-app').style.display = 'none';
  document.getElementById('pg-login').style.display = 'flex';
  document.getElementById('lu').value = '';
  document.getElementById('lp').value = '';
  document.getElementById('login-err').style.display = 'none';
  document.getElementById('login-err').textContent = '⚠ Usuario o contraseña incorrectos';
}

// ── INIT APP ──
function initApp() {
  const m = getMiembro(currentUser.miembroId) || { iniciales:'AD', color:'#DC2626', rol:'Admin' };
  const iniciales = m.iniciales || (currentUser.nombre||'AD').split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();

  function setAv(el, foto, ini, color) {
    if (!el) return;
    if (foto) {
      el.style.backgroundImage = `url(${foto})`;
      el.style.backgroundSize = 'cover';
      el.style.backgroundPosition = 'center';
      el.textContent = '';
    } else {
      el.style.backgroundImage = '';
      el.textContent = ini;
      el.style.background = color;
    }
  }

  setAv(document.getElementById('sb-av'), currentUser.foto, iniciales, m.color);
  const sbNm = document.getElementById('sb-nm');
  if (sbNm) { sbNm.innerHTML = ''; sbNm.appendChild(document.createTextNode(currentUser.nombre || m.nombre || 'Admin')); const vb = document.createElement('span'); vb.innerHTML = getRolVerifyBadge(currentUser.rol || m.rol); if (vb.firstChild) sbNm.appendChild(vb.firstChild); }
  document.getElementById('sb-rl').textContent = currentUser.rol || m.rol;

  setAv(document.getElementById('tb-av'), currentUser.foto, iniciales, m.color);
  const tbNm = document.getElementById('tb-nm');
  if (tbNm) { tbNm.innerHTML = ''; tbNm.appendChild(document.createTextNode(currentUser.nombre || m.nombre || 'Admin')); const vb2 = document.createElement('span'); vb2.innerHTML = getRolVerifyBadge(currentUser.rol || m.rol); if (vb2.firstChild) tbNm.appendChild(vb2.firstChild); }
  document.getElementById('tb-date').textContent = new Date().toLocaleDateString('es-CO',{weekday:'long',year:'numeric',month:'long',day:'numeric'});

  // Also update dropdown header
  setAv(document.getElementById('udd-av'), currentUser.foto, iniciales, m.color);
  document.getElementById('udd-name').textContent = currentUser.nombre || m.nombre || 'Admin';
  document.getElementById('udd-rol').textContent  = currentUser.rol || m.rol;
  document.getElementById('udd-verify').innerHTML = getRolVerifyBadge(currentUser.rol || m.rol);

  // Mostrar/ocultar secciones admin
  const showAdmin = isAdmin();
  document.getElementById('ni-miembros').style.display = 'flex';
  document.getElementById('ni-usuarios').style.display = showAdmin ? 'flex' : 'none';
  const uddAdmin = document.getElementById('udd-admin-item');
  if (uddAdmin) uddAdmin.style.display = showAdmin ? 'flex' : 'none';

  poblarFiltros();
  poblarModales();
  // Populate edit modal selects
  const _editOpts = MIEMBROS.map(m=>`<option value="${m.id}">${m.nombre}</option>`).join('');
  ['eap-mid','eoc-mid','epr-mid'].forEach(id=>{const _el=document.getElementById(id);if(_el)_el.innerHTML=_editOpts;});
  const _prestOpts = DB.prestamos.map(p=>{const m=getMiembro(p.miembroId);return `<option value="${p.id}">${m?.nombre||'?'} — ${fmt(p.monto)}</option>`;}).join('');
  const _epgPrest=document.getElementById('epg-prest');if(_epgPrest)_epgPrest.innerHTML=_prestOpts;
  renderDashboard();
  renderAportes();
  renderOnces();
  renderPrestamos();
  renderPagos();
  renderAhorros();
  renderMiembros();
  if (showAdmin) renderUsuarios();
  renderPerfil();
  loadChatDB(); renderChatList();
  // Init notification system
  _lastSeenMsgTs = chatDB.msgs.length
    ? Math.max(...chatDB.msgs.map(m => m.ts))
    : Date.now();
  _notifList = [];
  renderNotifDropdown();
  requestNotifPermission();
  startMsgPoller();

  go('dashboard', document.querySelector('.ni'));
}

// ── POBLAR SELECTORES ──
function poblarFiltros() {
  const años = [2022,2023,2024,2025,2026,2027,2028];
  const base = '<option value="">Todos</option>';
  const filApY = document.getElementById('fil-ap-year');
  if (filApY) filApY.innerHTML = base + años.map(a=>`<option value="${a}" ${a===2025?'selected':''}>${a}</option>`).join('');
  const filOcY = document.getElementById('fil-oc-year');
  if (filOcY) filOcY.innerHTML = base + años.map(a=>`<option value="${a}" ${a===2025?'selected':''}>${a}</option>`).join('');
  const filPrM = document.getElementById('fil-pr-miembro');
  if (filPrM) filPrM.innerHTML = base + MIEMBROS.map(m=>`<option value="${m.id}">${m.nombre}</option>`).join('');
  actualizarSelectsPago();
}

function poblarModales() {
  const opts = MIEMBROS.map(m=>`<option value="${m.id}">${m.nombre}</option>`).join('');
  ['ap-mid','oc-mid','pr-mid'].forEach(id => { const el=document.getElementById(id); if(el) el.innerHTML=opts; });
  const hoy = new Date().toISOString().split('T')[0];
  const prF = document.getElementById('pr-fecha'); if(prF) prF.value=hoy;
  const pgF = document.getElementById('pg-fecha'); if(pgF) pgF.value=hoy;
  const mesActual = getMes();
  ['ap-mes','oc-mes'].forEach(id => {
    const sel=document.getElementById(id); if(!sel) return;
    Array.from(sel.options).forEach(o=>{ if(o.value===mesActual) o.selected=true; });
  });
}

function actualizarSelectsPago() {
  const activos = DB.prestamos.filter(p=>p.estado==='activo');
  const selPg = document.getElementById('pg-prest');
  if (selPg) selPg.innerHTML = activos.map(p=>{
    const mem=getMiembro(p.miembroId);
    return `<option value="${p.id}">${mem?.nombre||'?'} — ${fmt(p.monto)} (${p.fecha})</option>`;
  }).join('') || '<option value="">Sin préstamos activos</option>';
  const selFil = document.getElementById('fil-pg-prest');
  if (selFil) selFil.innerHTML = '<option value="">Todos</option>' + DB.prestamos.map(p=>{
    const mem=getMiembro(p.miembroId);
    return `<option value="${p.id}">${mem?.nombre||'?'} — ${fmt(p.monto)}</option>`;
  }).join('');
}

// ── NAV ──
function go(sec, el) {
  document.querySelectorAll('.sec').forEach(s=>s.classList.remove('active'));
  document.querySelectorAll('.ni').forEach(n=>n.classList.remove('active'));
  const s = document.getElementById('s-'+sec);
  if (s) s.classList.add('active');
  if (el) el.classList.add('active');
  const titles = {
    dashboard:'Dashboard', aportes:'Aportes Mensuales', onces:'Pago de Onces',
    prestamos:'Préstamos', pagos:'Pagos de Cuotas', ahorros:'Ahorro Consolidado',
    gastos:'Gastos del Fondo',
    miembros:'Miembros', usuarios:'Gestión de Usuarios', perfil:'Mi Perfil', reportes:'Reportes', chat:'Mensajes',
    momentos:'Momentos & Recuerdos', actividades:'Otras Actividades'
  };
  document.getElementById('tb-ttl').textContent = titles[sec] || sec;
  if (sec === 'chat') initChatSection();
  if (window.innerWidth < 960) document.getElementById('sidebar').classList.remove('open');
}

function toggleSidebar() {
  const sb = document.getElementById('sidebar');
  const main = document.querySelector('.main');
  const overlay = document.getElementById('sidebar-overlay');
  const isMobile = window.innerWidth < 960;
  if (isMobile) {
    const isOpen = sb.classList.toggle('open');
    if (overlay) { overlay.classList.toggle('visible', isOpen); }
  } else {
    const isCollapsed = sb.classList.toggle('collapsed');
    if (main) main.classList.toggle('sidebar-collapsed', isCollapsed);
    // Also update margin smoothly
    main.style.marginLeft = isCollapsed ? '0' : 'var(--sw)';
  }
}

// ── MODALS ──
function openM(id) { document.getElementById(id).style.display='flex'; }
function closeM(id) { document.getElementById(id).style.display='none'; }
function closeOut(e, id) { if (e.target.id===id) closeM(id); }

// ── DASHBOARD ──
function renderDashboard() {
  const totalAportes   = DB.aportes.reduce((s,a)=>s+(a.valor||0),0);
  const totalOnces     = DB.onces.reduce((s,o)=>s+(o.valor||0),0);
  const presActivos    = DB.prestamos.filter(p=>p.estado==='activo');
  const totalPrestado  = presActivos.reduce((s,p)=>s+(p.monto||0),0);
  const totalIntereses = DB.pagos.reduce((s,p)=>s+(p.interes||0),0);
  const capActivos     = DB.pagos.filter(pg=>presActivos.some(pr=>pr.id===pg.prestamoId)).reduce((s,p)=>s+(p.capital||0),0);
  const saldoPend      = totalPrestado - capActivos;
  const saldo          = totalAportes + totalOnces + totalIntereses - saldoPend;

  const sg = document.getElementById('stats-grid');
  const icAportes = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/><path d="M8 12h8"/><path d="M12 8v8"/></svg>`;
  const icSaldo   = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>`;
  const icPrest   = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="9" width="18" height="12" rx="2"/><path d="M3 9l9-6 9 6"/><path d="M9 21V12h6v9"/></svg>`;
  const icInt     = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>`;
  if (sg) sg.innerHTML = `
    <div class="stat-card"><div class="sc-ic" style="background:#EFF6FF;color:#1E40AF">${icAportes}</div><div class="sc-lbl">Total Aportes</div><div class="sc-val" style="color:#1E40AF">${fmt(totalAportes)}</div><div class="sc-sub">${DB.aportes.length} registros</div></div>
    <div class="stat-card"><div class="sc-ic" style="background:#D1FAE5;color:#059669">${icSaldo}</div><div class="sc-lbl">Saldo Estimado</div><div class="sc-val" style="color:#059669">${fmt(saldo)}</div><div class="sc-sub">Ingresos − Saldo pendiente</div></div>
    <div class="stat-card"><div class="sc-ic" style="background:#FEF2F2;color:#DC2626">${icPrest}</div><div class="sc-lbl">Préstamos Activos</div><div class="sc-val" style="color:#DC2626">${fmt(totalPrestado)}</div><div class="sc-sub">${presActivos.length} préstamo(s)</div></div>
    <div class="stat-card"><div class="sc-ic" style="background:#FEF3C7;color:#D97706">${icInt}</div><div class="sc-lbl">Intereses Cobrados</div><div class="sc-val" style="color:#D97706">${fmt(totalIntereses)}</div><div class="sc-sub">Total histórico</div></div>
  `;

  // Anfitrión onces mes actual
  const anf = getAnfitrionMesActual();
  const wrap = document.getElementById('dash-host-wrap');
  if (wrap && anf) {
    wrap.innerHTML = `
      <div class="host-card">
        <div class="host-av" style="background:${anf.color}">${anf.iniciales}</div>
        <div class="host-info">
          <div class="host-label"><svg style="display:inline;vertical-align:middle;margin-right:.3rem" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></svg>Anfitriona de Onces — ${getMes()} ${getAño()}</div>
          <div class="host-name">${anf.nombre}</div>
          <div class="host-sub">${anf.rol} · Le corresponde organizar la reunión de onces este mes</div>
        </div>
        <span class="host-badge">Turno activo</span>
      </div>`;
  }

  // Estado aportes mes actual
  const mesActual = getMes(), añoActual = getAño();
  const aportesEste = DB.aportes.filter(a=>a.mes===mesActual&&a.año===añoActual);
  const das = document.getElementById('dash-aportes-status');
  if (das) das.innerHTML = `
    <p style="font-size:.78rem;color:var(--muted);margin-bottom:.8rem"><b>${mesActual} ${añoActual}</b></p>
    ${MIEMBROS.map(m=>{
      const pago = aportesEste.find(a=>a.miembroId===m.id);
      return `<div class="mov-item">
        <div class="av-sm" style="background:${m.color}">${m.iniciales}</div>
        <div class="mov-info"><div class="mov-desc" style="display:flex;align-items:center;gap:.3rem">${m.nombre}${getRolVerifyBadge(m.rol)}</div><div class="mov-sub">${m.rol}</div></div>
        ${pago ? `<span class="badge bg-green">✓ ${fmt(pago.valor)}</span>` : '<span class="badge bg-red">✗ Pendiente</span>'}
      </div>`;
    }).join('')}`;

  // Préstamos activos
  const dl = document.getElementById('dash-loans');
  if (dl) dl.innerHTML = presActivos.length===0
    ? '<div class="empty-state"><div>✅</div><p>Sin préstamos activos</p></div>'
    : presActivos.map(p=>{
        const mem=getMiembro(p.miembroId);
        const cap=DB.pagos.filter(x=>x.prestamoId===p.id).reduce((s,x)=>s+(x.capital||0),0);
        const pct=Math.min(100,Math.round((cap/p.monto)*100));
        return `<div style="margin-bottom:1.1rem">
          <div style="display:flex;justify-content:space-between;font-size:.85rem;margin-bottom:.4rem">
            <strong>${mem?.nombre}</strong><span style="color:var(--muted)">Saldo: ${fmt(p.monto-cap)}</span>
          </div>
          <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
          <div style="display:flex;justify-content:space-between;font-size:.73rem;color:var(--muted);margin-top:.25rem">
            <span>Pagado ${fmt(cap)} (${pct}%)</span><span>${DB.pagos.filter(x=>x.prestamoId===p.id).length}/${p.cuotas} cuotas · ${p.tasa}%/mes</span>
          </div>
        </div>`;
      }).join('');

  // Movimientos recientes
  const dm = document.getElementById('dash-movs');
  if (dm) {
    const movs = [
      ...DB.aportes.map(a=>({fecha:a.fecha,desc:`Aporte — ${getMiembro(a.miembroId)?.nombre}`,valor:a.valor,ic:`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 8v8M8 12h8"/></svg>`,cls:'green'})),
      ...DB.onces.map(o=>({fecha:o.fecha,desc:`Onces — ${getMiembro(o.miembroId)?.nombre}`,valor:o.valor,ic:`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></svg>`,cls:'blue'})),
      ...DB.pagos.map(p=>({fecha:p.fecha,desc:`Cuota — ${getMiembro(DB.prestamos.find(x=>x.id===p.prestamoId)?.miembroId)?.nombre}`,valor:p.total,ic:`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>`,cls:'green'})),
      ...DB.prestamos.map(pr=>({fecha:pr.fecha,desc:`Préstamo → ${getMiembro(pr.miembroId)?.nombre}`,valor:-pr.monto,ic:`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="9" width="18" height="12" rx="2"/><path d="M3 9l9-6 9 6"/><path d="M9 21V12h6v9"/></svg>`,cls:'red'}))
    ].sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||'')).slice(0,10);
    dm.innerHTML = movs.length ? movs.map(mv=>`
      <div class="mov-item">
        <div class="mov-ic ${mv.cls}">${mv.ic}</div>
        <div class="mov-info"><div class="mov-desc">${mv.desc}</div><div class="mov-sub">${formatFecha(mv.fecha)}</div></div>
        <div class="mov-val ${mv.valor<0?'neg':'pos'}">${fmt(Math.abs(mv.valor))}</div>
      </div>`).join('') : '<div class="empty-state">Sin movimientos</div>';
  }
}

// ── APORTES ──
function renderAportes() {
  const año=document.getElementById('fil-ap-year')?.value;
  const mes=document.getElementById('fil-ap-mes')?.value;
  let data=[...DB.aportes];
  if(año) data=data.filter(a=>String(a.año)===String(año));
  if(mes) data=data.filter(a=>a.mes===mes);
  data.sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));
  const total=data.reduce((s,a)=>s+(a.valor||0),0);
  const el=document.getElementById('tbl-aportes'); if(!el) return;
  if(!data.length){el.innerHTML='<div class="empty-state"><div><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 8v8M8 12h8"/></svg></div><p>No hay aportes con estos filtros</p></div>';return;}
  el.innerHTML=`<div class="tw"><table class="data-table">
    <thead><tr><th>#</th><th>Miembro</th><th>Cargo</th><th>Mes</th><th>Año</th><th>Valor</th><th>Fecha</th><th>Obs.</th><th>Acciones</th></tr></thead>
    <tbody>${data.map((a,i)=>{
      const m=getMiembro(a.miembroId);
      return `<tr>
        <td>${i+1}</td>
        <td><div style="display:flex;align-items:center;gap:.5rem"><div class="av-sm" style="background:${m?.color}">${m?.iniciales}</div><span>${m?.nombre||'—'}</span>${m?getRolVerifyBadge(m.rol):''}</div></td>
        <td><span class="badge bg-navy">${m?.rol||''}</span></td>
        <td>${a.mes}</td><td>${a.año}</td>
        <td><strong>${fmt(a.valor)}</strong></td>
        <td>${formatFecha(a.fecha)}</td>
        <td>${a.obs||'—'}</td>
        <td style="white-space:nowrap">
          ${a.foto?`<button class="btn-sm btn-foto" onclick="verFoto(DB.aportes.find(x=>x.id===${a.id})?.foto,'Evidencia Aporte')">Ver</button> `:'<span style="font-size:.7rem;color:var(--muted)">Sin foto</span> '}
          <button class="btn-sm btn-del" onclick="deleteAporte(${a.id})">Eliminar</button>
        </td>
      </tr>`;
    }).join('')}</tbody>
    <tfoot><tr><td colspan="5">TOTAL</td><td><strong>${fmt(total)}</strong></td><td colspan="3">${data.length} registros</td></tr></tfoot>
  </table></div>`;
}

function saveAporte() {
  const miembroId=parseInt(document.getElementById('ap-mid').value);
  const mes=document.getElementById('ap-mes').value;
  const año=parseInt(document.getElementById('ap-year').value);
  const valor=parseFloat(document.getElementById('ap-valor').value);
  const obs=document.getElementById('ap-obs').value.trim();
  const foto=uploadedFiles['ap-preview']||null;
  if(!miembroId||!mes||!año||isNaN(valor)||valor<=0){toast('Complete todos los campos','error');return;}
  if(DB.aportes.find(a=>a.miembroId===miembroId&&a.mes===mes&&a.año===año)){toast('Ya existe aporte de este miembro para ese mes/año','error');return;}
  DB.aportes.push({id:nextId(DB.aportes),miembroId,mes,año,valor,obs,foto,fecha:`${año}-${String(MESES.indexOf(mes)+1).padStart(2,'0')}-05`});
  delete uploadedFiles['ap-preview'];
  resetUpload('ap-upload-ico','ap-upload-txt','ap-preview','','Sube foto del recibo o comprobante');
  saveDB();closeM('m-aporte');renderAportes();renderDashboard();renderAhorros();
  toast('Aporte registrado ✓');
}

function deleteAporte(id) {
  if(!confirm('¿Eliminar este aporte?'))return;
  DB.aportes=DB.aportes.filter(a=>a.id!==id);
  saveDB();renderAportes();renderDashboard();renderAhorros();
  toast('Aporte eliminado');
}

// ── ONCES ──
function renderOnces() {
  const añoFil = document.getElementById('fil-oc-year')?.value;
  const mesFil = document.getElementById('fil-oc-mes')?.value;
  const el = document.getElementById('tbl-onces'); if (!el) return;

  // ── Construir timeline de rotación de onces ──
  const añoBase = parseInt(añoFil) || getAño();
  const mesActualIdx = new Date().getMonth(); // 0-based
  const añoActual = getAño();

  // Generar lista de meses para el año filtrado
  const mesesTimeline = MESES.map((mes, idx) => {
    const anf = getAnfitrion(mes, añoBase);
    const pagosEste = DB.onces.filter(o => o.mes === mes && o.año === añoBase);
    const totalPagado = pagosEste.reduce((s, o) => s + (o.valor || 0), 0);
    const pagantes = pagosEste.map(o => o.miembroId);
    const todosPagaron = MIEMBROS.every(m => pagantes.includes(m.id));
    const algunoPago = pagantes.length > 0;
    const esMesActual = (idx === mesActualIdx && añoBase === añoActual);
    const esPasado = añoBase < añoActual || (añoBase === añoActual && idx < mesActualIdx);
    return { mes, idx, anf, pagosEste, totalPagado, pagantes, todosPagaron, algunoPago, esMesActual, esPasado };
  });

  // Filtrar si hay filtro de mes
  const timelineFiltrado = mesFil ? mesesTimeline.filter(t => t.mes === mesFil) : mesesTimeline;

  // ── Hero card del mes actual / próximo ──
  const mesHero = mesesTimeline.find(t => t.esMesActual) || mesesTimeline.find(t => !t.esPasado) || mesesTimeline[mesActualIdx];

  let html = '';

  if (!mesFil) {
    // Hero card grande del mes activo
    html += `
    <div class="onces-hero">
      <div class="onces-hero-left">
        <div class="onces-hero-badge">${mesHero.esMesActual ? '🟢 Mes en curso' : '📅 Próximo'}</div>
        <div class="onces-hero-av" style="background:${mesHero.anf.color}">${mesHero.anf.iniciales}</div>
        <div>
          <div class="onces-hero-label">Anfitriona de Onces — ${mesHero.mes} ${añoBase}</div>
          <div class="onces-hero-name">${mesHero.anf.nombre}</div>
          <div class="onces-hero-rol">${mesHero.anf.rol}</div>
        </div>
      </div>
      <div class="onces-hero-right">
        <div class="onces-hero-stat">
          <span class="onces-hero-stat-val">${mesHero.pagantes.length}/${MIEMBROS.length}</span>
          <span class="onces-hero-stat-lbl">Han pagado</span>
        </div>
        <div class="onces-hero-stat">
          <span class="onces-hero-stat-val">${fmt(mesHero.totalPagado)}</span>
          <span class="onces-hero-stat-lbl">Recaudado</span>
        </div>
        <div class="onces-hero-members">
          ${MIEMBROS.map(m => {
            const pago = mesHero.pagosEste.find(o => o.miembroId === m.id);
            return `<div class="onces-hero-member ${pago ? 'pagado' : 'pendiente'}" title="${m.nombre}: ${pago ? '$ 15.000 ✓' : 'Pendiente · $ 15.000'}">
              <div class="onces-hero-member-av" style="background:${m.color}">${m.iniciales}</div>
              <div class="onces-hero-member-name">${m.nombre.split(' ')[0]}</div>
              <div class="onces-hero-member-status">${pago ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>` : `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`}</div>
            </div>`;
          }).join('')}
        </div>
      </div>
    </div>`;

    // ── Timeline de todos los meses ──
    html += `<div class="onces-timeline-title">Rotación anual ${añoBase}</div>
    <div class="onces-timeline">`;

    mesesTimeline.forEach(t => {
      let estado = '';
      let estadoClass = '';
      if (t.todosPagaron) { estado = 'Completado'; estadoClass = 'completado'; }
      else if (t.algunoPago) { estado = 'Parcial'; estadoClass = 'parcial'; }
      else if (t.esMesActual) { estado = 'En curso'; estadoClass = 'en-curso'; }
      else if (t.esPasado) { estado = 'Sin pago'; estadoClass = 'sin-pago'; }
      else { estado = 'Pendiente'; estadoClass = 'pendiente'; }

      html += `
      <div class="onces-month-card ${estadoClass} ${t.esMesActual ? 'actual' : ''}">
        <div class="omc-header">
          <span class="omc-mes">${t.mes.slice(0,3)}</span>
          <span class="omc-status-dot ${estadoClass}"></span>
        </div>
        <div class="omc-av" style="background:${t.anf.color}">${t.anf.iniciales}</div>
        <div class="omc-name">${t.anf.nombre.split(' ')[0]}</div>
        <div class="omc-miembros">
          ${MIEMBROS.map(m => {
            const ok = t.pagantes.includes(m.id);
            return `<div class="omc-pip ${ok ? 'ok' : ''}" title="${m.nombre}: ${ok ? 'Pagó' : 'Pendiente'}" style="background:${ok ? m.color : 'var(--border2)'}"></div>`;
          }).join('')}
        </div>
        <div class="omc-badge ${estadoClass}">${estado}</div>
      </div>`;
    });

    html += `</div>`;
  }

  // ── Tabla de pagos ──
  let data = [...DB.onces];
  if (añoFil) data = data.filter(o => String(o.año) === String(añoFil));
  if (mesFil) data = data.filter(o => o.mes === mesFil);
  data.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  const total = data.reduce((s, o) => s + (o.valor || 0), 0);

  if (!data.length) {
    html += '<div class="empty-state"><div><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></svg></div><p>No hay pagos de onces con estos filtros</p></div>';
  } else {
    html += `<div class="tw" style="margin-top:1.2rem"><table class="data-table">
      <thead><tr><th>#</th><th>Miembro</th><th>Mes / Año</th><th>Valor</th><th>Fecha</th><th>Obs.</th><th>Acciones</th></tr></thead>
      <tbody>${data.map((o, i) => {
        const m = getMiembro(o.miembroId);
        return `<tr>
          <td>${i + 1}</td>
          <td><div style="display:flex;align-items:center;gap:.5rem"><div class="av-sm" style="background:${m?.color}">${m?.iniciales}</div><span>${m?.nombre}</span>${m?getRolVerifyBadge(m.rol):''}</div></td>
          <td>${o.mes} ${o.año}</td>
          <td><strong>${fmt(o.valor)}</strong></td>
          <td>${formatFecha(o.fecha)}</td>
          <td>${o.obs || '—'}</td>
          <td style="white-space:nowrap">
            ${o.foto ? `<button class="btn-sm btn-foto" onclick="verFoto(DB.onces.find(x=>x.id===${o.id})?.foto,'Comprobante Onces')">Ver</button> ` : '<span style="font-size:.7rem;color:var(--muted)">Sin foto</span> '}
            <button class="btn-sm btn-del" onclick="deleteOnce(${o.id})">Eliminar</button>
          </td>
        </tr>`;
      }).join('')}</tbody>
      <tfoot><tr><td colspan="3">TOTAL</td><td><strong>${fmt(total)}</strong></td><td colspan="3">${data.length} registros</td></tr></tfoot>
    </table></div>`;
  }

  el.innerHTML = html;
}

function saveOnce() {
  const miembroId=parseInt(document.getElementById('oc-mid').value);
  const mes=document.getElementById('oc-mes').value;
  const año=parseInt(document.getElementById('oc-year').value);
  const valor=parseFloat(document.getElementById('oc-valor').value);
  const obs=document.getElementById('oc-obs').value.trim();
  const foto=uploadedFiles['oc-preview']||null;
  if(!miembroId||!mes||!año||isNaN(valor)||valor<=0){toast('Complete todos los campos','error');return;}
  DB.onces.push({id:nextId(DB.onces),miembroId,mes,año,valor,obs,foto,fecha:`${año}-${String(MESES.indexOf(mes)+1).padStart(2,'0')}-10`});
  delete uploadedFiles['oc-preview'];
  resetUpload('oc-upload-ico','oc-upload-txt','oc-preview','','Sube foto del comprobante');
  saveDB();closeM('m-once');renderOnces();renderDashboard();renderAhorros();
  toast('Pago de onces registrado ✓');
}

function deleteOnce(id) {
  if(!confirm('¿Eliminar?'))return;
  DB.onces=DB.onces.filter(o=>o.id!==id);
  saveDB();renderOnces();renderDashboard();renderAhorros();
  toast('Registro eliminado');
}

// ── PRÉSTAMOS ──
function renderPrestamos() {
  const estado=document.getElementById('fil-pr-estado')?.value;
  const miembroId=document.getElementById('fil-pr-miembro')?.value;
  let data=[...DB.prestamos];
  if(estado) data=data.filter(p=>p.estado===estado);
  if(miembroId) data=data.filter(p=>String(p.miembroId)===String(miembroId));
  data.sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));
  const el=document.getElementById('tbl-prestamos'); if(!el) return;
  if(!data.length){el.innerHTML='<div class="empty-state"><div><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="9" width="18" height="12" rx="2"/><path d="M3 9l9-6 9 6"/><path d="M9 21V12h6v9"/></svg></div><p>No hay préstamos</p></div>';return;}
  el.innerHTML=`<div class="tw"><table class="data-table">
    <thead><tr><th>#</th><th>Miembro</th><th>Fecha</th><th>Monto</th><th>Tasa</th><th>Cuotas</th><th>Capital Pagado</th><th>Saldo</th><th>Próx. Interés</th><th>Estado</th><th>Obs.</th><th>Acciones</th></tr></thead>
    <tbody>${data.map((p,i)=>{
      const m=getMiembro(p.miembroId);
      const cap=DB.pagos.filter(x=>x.prestamoId===p.id).reduce((s,x)=>s+(x.capital||0),0);
      const saldo=p.monto-cap;
      const pagosN=DB.pagos.filter(x=>x.prestamoId===p.id).length;
      return `<tr>
        <td>${i+1}</td><td>${m?.nombre||'—'}</td>
        <td>${formatFecha(p.fecha)}</td><td><strong>${fmt(p.monto)}</strong></td>
        <td>${p.tasa}%</td><td>${pagosN}/${p.cuotas}</td>
        <td>${fmt(cap)}</td><td><strong style="color:${saldo>0?'var(--red)':'var(--green)'}">${fmt(saldo)}</strong></td>
        <td>${p.estado==='activo'?fmt(Math.round(saldo*(p.tasa/100))):'—'}</td>
        <td><span class="badge ${p.estado==='activo'?'bg-orange':'bg-green'}">${p.estado==='activo'?'Activo':'Pagado'}</span></td>
        <td style="max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${p.obs||'—'}</td>
        <td style="white-space:nowrap">
          ${p.foto?`<button class="btn-sm btn-foto" onclick="verFoto(DB.prestamos.find(x=>x.id===${p.id})?.foto,'Documento Préstamo')">Ver</button><br>`:''}
          <button class="btn-sm btn-edit" onclick="togglePrestamo(${p.id})">${p.estado==='activo'?'Cerrar':'Activar'}</button>
          <button class="btn-sm btn-del" onclick="deletePrestamo(${p.id})" style="margin-top:2px">Eliminar</button>
        </td>
      </tr>`;
    }).join('')}</tbody>
  </table></div>`;
}

function savePrestamo() {
  const miembroId=parseInt(document.getElementById('pr-mid').value);
  const fecha=document.getElementById('pr-fecha').value;
  const monto=parseFloat(document.getElementById('pr-monto').value);
  const tasa=parseFloat(document.getElementById('pr-tasa').value);
  const cuotas=parseInt(document.getElementById('pr-cuotas').value);
  const estado=document.getElementById('pr-estado').value;
  const obs=document.getElementById('pr-obs').value.trim();
  const foto=uploadedFiles['pr-preview']||null;
  if(!miembroId||!fecha||isNaN(monto)||monto<=0||isNaN(tasa)||isNaN(cuotas)){toast('Complete todos los campos','error');return;}
  DB.prestamos.push({id:nextId(DB.prestamos),miembroId,fecha,monto,tasa,cuotas,estado,obs,foto});
  delete uploadedFiles['pr-preview'];
  resetUpload('pr-upload-ico','pr-upload-txt','pr-preview','','Adjunta documento o pagaré');
  saveDB();closeM('m-prest');renderPrestamos();renderDashboard();actualizarSelectsPago();
  toast('Préstamo registrado ✓');
}

function togglePrestamo(id) {
  const p=DB.prestamos.find(x=>x.id===id); if(!p) return;
  p.estado=p.estado==='activo'?'pagado':'activo';
  saveDB();renderPrestamos();renderDashboard();actualizarSelectsPago();
  toast(`Préstamo marcado como ${p.estado}`);
}

function deletePrestamo(id) {
  if(!confirm('¿Eliminar este préstamo y todos sus pagos?'))return;
  DB.prestamos=DB.prestamos.filter(p=>p.id!==id);
  DB.pagos=DB.pagos.filter(p=>p.prestamoId!==id);
  saveDB();renderPrestamos();renderPagos();renderDashboard();actualizarSelectsPago();
  toast('Préstamo eliminado');
}

// ── PAGOS ──
function updPagoInfo() {
  const id=parseInt(document.getElementById('pg-prest').value);
  const p=DB.prestamos.find(x=>x.id===id);
  const info=document.getElementById('pg-info');
  if(!p){if(info)info.style.display='none';return;}
  const pagosH=DB.pagos.filter(x=>x.prestamoId===id);
  const capPag=pagosH.reduce((s,x)=>s+(x.capital||0),0);
  const saldo=p.monto-capPag;
  const rest=p.cuotas-pagosH.length;
  const intEst=Math.round(saldo*(p.tasa/100));
  const capSug=rest>0?Math.round(saldo/rest):saldo;
  if(info){
    info.style.display='block';
    info.innerHTML=`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:.4rem;font-size:.81rem">
      <div><span style="color:var(--muted)">Titular:</span> <strong>${getMiembro(p.miembroId)?.nombre||'—'}</strong></div>
      <div><span style="color:var(--muted)">Saldo:</span> <strong style="color:var(--red)">${fmt(saldo)}</strong></div>
      <div><span style="color:var(--muted)">Interés est. (${p.tasa}%):</span> <strong style="color:var(--amber)">${fmt(intEst)}</strong></div>
      <div><span style="color:var(--muted)">Capital sug.:</span> <strong>${fmt(capSug)}</strong></div>
      <div><span style="color:var(--muted)">Cuotas:</span> <strong>${pagosH.length}/${p.cuotas}</strong> (${rest} rest.)</div>
    </div>`;
  }
  const pgCap=document.getElementById('pg-cap'); if(pgCap) pgCap.value=capSug;
  const pgInt=document.getElementById('pg-int'); if(pgInt) pgInt.value=intEst;
  updTot();
}

function updTot() {
  const cap=parseFloat(document.getElementById('pg-cap')?.value)||0;
  const int=parseFloat(document.getElementById('pg-int')?.value)||0;
  const tot=document.getElementById('pg-tot'); if(tot) tot.value=Math.round(cap+int);
}

function renderPagos() {
  const pid=document.getElementById('fil-pg-prest')?.value;
  let data=[...DB.pagos];
  if(pid) data=data.filter(p=>String(p.prestamoId)===String(pid));
  data.sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));
  const el=document.getElementById('tbl-pagos'); if(!el) return;
  if(!data.length){el.innerHTML='<div class="empty-state"><div><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg></div><p>No hay pagos de cuotas</p></div>';return;}
  const tCap=data.reduce((s,p)=>s+(p.capital||0),0);
  const tInt=data.reduce((s,p)=>s+(p.interes||0),0);
  const tTot=data.reduce((s,p)=>s+(p.total||0),0);
  el.innerHTML=`<div class="tw"><table class="data-table">
    <thead><tr><th>#</th><th>Miembro</th><th>Fecha</th><th>Capital</th><th>Intereses</th><th>Total</th><th>Obs.</th><th>Acciones</th></tr></thead>
    <tbody>${data.map((p,i)=>{
      const pr=DB.prestamos.find(x=>x.id===p.prestamoId);
      const mem=getMiembro(pr?.miembroId);
      return `<tr>
        <td>${i+1}</td><td>${mem?.nombre||'—'}</td>
        <td>${formatFecha(p.fecha)}</td><td>${fmt(p.capital)}</td>
        <td><span class="badge bg-orange">${fmt(p.interes)}</span></td>
        <td><strong>${fmt(p.total)}</strong></td>
        <td>${p.obs||'—'}</td>
        <td style="white-space:nowrap">
          ${p.foto?`<button class="btn-sm btn-foto" onclick="verFoto(DB.pagos.find(x=>x.id===${p.id})?.foto,'Comprobante Pago')">Ver</button> `:'<span style="font-size:.7rem;color:var(--muted)">Sin foto</span> '}
          <button class="btn-sm btn-del" onclick="deletePago(${p.id})">Eliminar</button>
        </td>
      </tr>`;
    }).join('')}</tbody>
    <tfoot><tr><td colspan="3">TOTALES</td><td><strong>${fmt(tCap)}</strong></td><td><strong>${fmt(tInt)}</strong></td><td><strong>${fmt(tTot)}</strong></td><td colspan="2">${data.length} pagos</td></tr></tfoot>
  </table></div>`;
}

function savePago() {
  const prestamoId=parseInt(document.getElementById('pg-prest').value);
  const fecha=document.getElementById('pg-fecha').value;
  const capital=parseFloat(document.getElementById('pg-cap').value)||0;
  const interes=parseFloat(document.getElementById('pg-int').value)||0;
  const total=capital+interes;
  const obs=document.getElementById('pg-obs').value.trim();
  const foto=uploadedFiles['pg-preview']||null;
  if(!prestamoId||!fecha||total<=0){toast('Complete los campos correctamente','error');return;}
  DB.pagos.push({id:nextId(DB.pagos),prestamoId,fecha,capital,interes,total,obs,foto});
  delete uploadedFiles['pg-preview'];
  resetUpload('pg-upload-ico','pg-upload-txt','pg-preview','','Sube foto o PDF del comprobante');
  ['pg-cap','pg-int','pg-tot'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
  const info=document.getElementById('pg-info');if(info)info.style.display='none';
  saveDB();closeM('m-pago');renderPagos();renderPrestamos();renderDashboard();
  toast('Pago registrado ✓');
}

function deletePago(id) {
  if(!confirm('¿Eliminar este pago?'))return;
  DB.pagos=DB.pagos.filter(p=>p.id!==id);
  saveDB();renderPagos();renderPrestamos();renderDashboard();
  toast('Pago eliminado');
}

// ── AHORROS ──
function renderAhorros() {
  const años=[2022,2023,2024,2025];
  const tAp=DB.aportes.reduce((s,a)=>s+a.valor,0);
  const tOc=DB.onces.reduce((s,o)=>s+o.valor,0);
  const tInt=DB.pagos.reduce((s,p)=>s+(p.interes||0),0);
  const grand=tAp+tOc+tInt;
  const ahCards=document.getElementById('ah-stats');
  if(ahCards) ahCards.innerHTML=`
    <div class="stat-card"><div class="sc-ic" style="background:#EFF6FF;color:#1E40AF"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 8v8M8 12h8"/></svg></div><div class="sc-lbl">Total Aportes</div><div class="sc-val" style="color:#1E40AF">${fmt(tAp)}</div><div class="sc-sub">Histórico</div></div>
    <div class="stat-card"><div class="sc-ic" style="background:#D1FAE5;color:#059669"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></svg></div><div class="sc-lbl">Total Onces</div><div class="sc-val" style="color:#059669">${fmt(tOc)}</div><div class="sc-sub">Histórico</div></div>
    <div class="stat-card"><div class="sc-ic" style="background:#FEF3C7;color:#D97706">💹</div><div class="sc-lbl">Intereses</div><div class="sc-val" style="color:#D97706">${fmt(tInt)}</div><div class="sc-sub">De préstamos</div></div>
    <div class="stat-card"><div class="sc-ic" style="background:#FEF2F2;color:#DC2626">📊</div><div class="sc-lbl">Gran Total</div><div class="sc-val" style="color:#DC2626">${fmt(grand)}</div><div class="sc-sub">Aportes+Onces+Intereses</div></div>
  `;
  const rows=MIEMBROS.map(m=>{
    const rowA={};let tot=0;
    años.forEach(año=>{
      const ap=DB.aportes.filter(a=>a.miembroId===m.id&&a.año===año).reduce((s,a)=>s+a.valor,0);
      const oc=DB.onces.filter(o=>o.miembroId===m.id&&o.año===año).reduce((s,o)=>s+o.valor,0);
      rowA[año]={ap,oc,sub:ap+oc};tot+=ap+oc;
    });
    return{m,rowA,tot};
  });
  const el=document.getElementById('tbl-ahorros');
  if(el) el.innerHTML=`<table class="ahorro-table">
    <thead>
      <tr><th style="text-align:left">Miembro</th>${años.map(a=>`<th colspan="3">${a}</th>`).join('')}<th>TOTAL</th></tr>
      <tr style="font-size:.65rem">${años.map(()=>'<th>Aportes</th><th>Onces</th><th>Sub</th>').join('')}<th></th></tr>
    </thead>
    <tbody>${rows.map(r=>`<tr>
      <td style="text-align:left"><div style="display:flex;align-items:center;gap:.5rem"><div class="av-sm" style="background:${r.m.color}">${r.m.iniciales}</div><span>${r.m.nombre}</span>${getRolVerifyBadge(r.m.rol)}</div></td>
      ${años.map(año=>`<td>${fmt(r.rowA[año]?.ap||0)}</td><td>${fmt(r.rowA[año]?.oc||0)}</td><td><strong>${fmt(r.rowA[año]?.sub||0)}</strong></td>`).join('')}
      <td><strong style="color:var(--red)">${fmt(r.tot)}</strong></td>
    </tr>`).join('')}</tbody>
    <tfoot><tr>
      <td style="text-align:left">TOTALES</td>
      ${años.map(año=>{
        const ap=rows.reduce((s,r)=>s+(r.rowA[año]?.ap||0),0);
        const oc=rows.reduce((s,r)=>s+(r.rowA[año]?.oc||0),0);
        return `<td>${fmt(ap)}</td><td>${fmt(oc)}</td><td>${fmt(ap+oc)}</td>`;
      }).join('')}
      <td>${fmt(rows.reduce((s,r)=>s+r.tot,0))}</td>
    </tr></tfoot>
  </table>`;
}

// ── MIEMBROS ──
function renderMiembros() {
  const el=document.getElementById('mem-grid'); if(!el) return;
  el.innerHTML=MIEMBROS.map(m=>{
    const tAp=DB.aportes.filter(a=>a.miembroId===m.id).reduce((s,a)=>s+a.valor,0);
    const tOc=DB.onces.filter(o=>o.miembroId===m.id).reduce((s,o)=>s+o.valor,0);
    const meses=DB.aportes.filter(a=>a.miembroId===m.id).length;
    const prest=DB.prestamos.filter(p=>p.miembroId===m.id&&p.estado==='activo').length;
    return `<div class="member-card">
      <div class="member-card-top-bar"></div>
      <div class="member-avatar" style="background:${m.color}">${m.iniciales}</div>
      <div class="member-name-row">
        <div class="member-name">${m.nombre}</div>
        ${getRolVerifyBadge(m.rol)}
      </div>
      <div class="member-role">${m.rol}</div>
      <div class="member-stats">
        <div class="member-stat"><div class="member-stat-label">Aportes</div><div class="member-stat-value">${fmt(tAp)}</div></div>
        <div class="member-stat"><div class="member-stat-label">Onces</div><div class="member-stat-value">${fmt(tOc)}</div></div>
        <div class="member-stat"><div class="member-stat-label">Meses</div><div class="member-stat-value">${meses}</div></div>
        <div class="member-stat"><div class="member-stat-label">Préstamos</div><div class="member-stat-value">${prest}</div></div>
      </div>
      <div style="margin-top:.8rem;font-size:.8rem;color:var(--muted)">Total acumulado: <strong style="color:var(--navy)">${fmt(tAp+tOc)}</strong></div>
    </div>`;
  }).join('');
}

// ── USUARIOS ──
function renderUsuarios() {
  const el=document.getElementById('usr-grid'); if(!el) return;
  el.innerHTML=USUARIOS.map((u,i)=>{
    const ini=(u.nombre||u.user).split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();
    const inactivo=u.estado==='inactivo';
    const canEdit=canEditRoles();
    return `<div class="member-card" style="position:relative;${inactivo?'opacity:.7':''}">
      <div class="member-card-top-bar" style="background:${inactivo?'var(--border)':'linear-gradient(90deg,var(--red),var(--blue-lt))'}"></div>
      <div class="member-avatar" style="background:${u.color||'#0F1F3D'}">${ini}</div>
      <div class="member-name-row">
        <div class="member-name">${u.nombre||u.user}</div>
        ${getRolVerifyBadge(u.rol)}
      </div>
      <div class="member-role">${u.rol||'Miembro'}</div>
      <div style="font-size:.78rem;color:var(--muted);margin-top:.2rem">@${u.user}</div>
      <div style="margin-top:.5rem;display:flex;gap:.4rem;justify-content:center;flex-wrap:wrap">
        <span class="badge ${u.admin?'bg-blue':'bg-navy'}">${u.admin?'Admin':'Usuario'}</span>
        ${inactivo?'<span class="inactive-banner">Inactivo</span>':'<span class="badge bg-green">Activo</span>'}
      </div>
      ${canEdit?`<div style="display:flex;gap:.4rem;justify-content:center;margin-top:.8rem;flex-wrap:wrap">
        <button class="btn-sm btn-edit" onclick="openEditUser(${i})">✏ Editar</button>
        ${i>=5?`<button class="btn-sm btn-del" onclick="deleteUser(${i})">Eliminar</button>`:''}
      </div>`:''}
    </div>`;
  }).join('');
}

function selColor(el,color) {
  document.querySelectorAll('.color-opt').forEach(c=>c.style.outline='none');
  el.style.outline='3px solid var(--blue2)';
  selectedAvatarColor=color;
}

function addUser() {
  const nombre=document.getElementById('nu-name').value.trim();
  const user  =document.getElementById('nu-user').value.trim().toLowerCase();
  const pass  =document.getElementById('nu-pass').value;
  const pass2 =document.getElementById('nu-pass2').value;
  const rol   =document.getElementById('nu-rol').value;
  const estado=document.getElementById('nu-estado').value;
  if(!nombre||!user||!pass){toast('Complete todos los campos','error');return;}
  if(pass!==pass2){toast('Las contraseñas no coinciden','error');return;}
  if(pass.length<6){toast('Contraseña mínimo 6 caracteres','error');return;}
  if(USUARIOS.find(u=>u.user===user)){toast('Ese usuario ya existe','error');return;}
  USUARIOS.push({user,pass,miembroId:1,admin:rol==='Admin',nombre,rol,color:selectedAvatarColor,estado});
  saveUsers();closeM('m-newusr');renderUsuarios();
  toast('Usuario creado ✓');
}

function openEditUser(idx) {
  const u=USUARIOS[idx]; if(!u) return;
  document.getElementById('eu-idx').value=idx;
  document.getElementById('eu-name').value=u.nombre||'';
  document.getElementById('eu-rol').value=u.rol||'Miembro';
  document.getElementById('eu-estado').value=u.estado||'activo';
  document.getElementById('eu-pass').value='';
  document.getElementById('eu-inactivo-note').style.display='none';

  // Solo admins pueden cambiar roles
  const euRolWrap=document.getElementById('eu-rol-wrap');
  if(euRolWrap) euRolWrap.style.opacity=canEditRoles()?'1':'0.5';
  const euRol=document.getElementById('eu-rol');
  if(euRol) euRol.disabled=!canEditRoles();

  openM('m-editusr');
}

function toggleInactivoNote() {
  const sel=document.getElementById('eu-estado');
  const note=document.getElementById('eu-inactivo-note');
  if(note) note.style.display=sel?.value==='inactivo'?'block':'none';
}

function saveEditUser() {
  const idx=parseInt(document.getElementById('eu-idx').value);
  const nombre=document.getElementById('eu-name').value.trim();
  const pass  =document.getElementById('eu-pass').value;
  const estado=document.getElementById('eu-estado').value;
  const rol   =document.getElementById('eu-rol').value;
  if(!nombre){toast('El nombre es obligatorio','error');return;}
  USUARIOS[idx].nombre=nombre;
  USUARIOS[idx].estado=estado;
  if(canEditRoles()) {
    USUARIOS[idx].rol=rol;
    USUARIOS[idx].admin=rol==='Admin';
  }
  if(pass.length>=6) USUARIOS[idx].pass=pass;
  saveUsers();closeM('m-editusr');renderUsuarios();
  // Si se editó el usuario actual
  if(currentUser&&currentUser.user===USUARIOS[idx].user){
    currentUser=USUARIOS[idx];
    const sbNm=document.getElementById('sb-nm');
    if(sbNm){sbNm.innerHTML='';sbNm.appendChild(document.createTextNode(nombre));const vb=document.createElement('span');vb.innerHTML=getRolVerifyBadge(rol||currentUser.rol);if(vb.firstChild)sbNm.appendChild(vb.firstChild);}
    document.getElementById('sb-rl').textContent=rol||currentUser.rol;
    const tbNm=document.getElementById('tb-nm');
    if(tbNm){tbNm.innerHTML='';tbNm.appendChild(document.createTextNode(nombre));const vb2=document.createElement('span');vb2.innerHTML=getRolVerifyBadge(rol||currentUser.rol);if(vb2.firstChild)tbNm.appendChild(vb2.firstChild);}
    document.getElementById('udd-verify').innerHTML=getRolVerifyBadge(rol||currentUser.rol);
  }
  toast('Usuario actualizado ✓');
}

function deleteUser(idx) {
  if(idx<5){toast('No se pueden eliminar los usuarios base','error');return;}
  if(!confirm('¿Eliminar este usuario?'))return;
  USUARIOS.splice(idx,1);
  saveUsers();renderUsuarios();
  toast('Usuario eliminado');
}

// ── PERFIL ──
function renderPerfil() {
  const m=getMiembro(currentUser.miembroId)||{iniciales:'AD',color:'#DC2626',rol:'Admin'};
  const iniciales=m.iniciales||(currentUser.nombre||'AD').split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();
  const av=document.getElementById('perfil-av-big');
  if(av){
    if(currentUser.foto){av.style.backgroundImage=`url(${currentUser.foto})`;av.style.backgroundSize='cover';av.style.backgroundPosition='center';av.textContent='';}
    else{av.style.backgroundImage='';av.textContent=iniciales;av.style.background=m.color||'#DC2626';}
  }
  const nn=document.getElementById('pn-name');
  if(nn){ nn.innerHTML=''; nn.appendChild(document.createTextNode(currentUser.nombre||m.nombre||'')); const vbn=document.createElement('span'); vbn.innerHTML=getRolVerifyBadge(currentUser.rol||m.rol); if(vbn.firstChild) nn.appendChild(vbn.firstChild); }
  const nr=document.getElementById('pn-rol'); if(nr)nr.textContent=currentUser.rol||m.rol||'';
  const nu=document.getElementById('pn-user');if(nu)nu.textContent=currentUser.user||'';
  const pf=document.getElementById('pf-name');if(pf)pf.value=currentUser.nombre||'';
  const pu=document.getElementById('pf-user');if(pu)pu.value=currentUser.user||'';
  const pr=document.getElementById('pf-rol'); if(pr)pr.value=currentUser.rol||'Miembro';

  // Solo admins pueden editar el campo rol en su propio perfil
  const pfRolWrap=document.getElementById('pf-rol-wrap');
  if(pfRolWrap){
    pfRolWrap.style.opacity=canEditRoles()?'1':'0.55';
    const pfRolSel=document.getElementById('pf-rol');
    if(pfRolSel) pfRolSel.disabled=!canEditRoles();
  }

  const res=document.getElementById('perfil-resumen');
  if(res){
    const tAp=DB.aportes.filter(a=>a.miembroId===currentUser.miembroId).reduce((s,a)=>s+a.valor,0);
    const tOc=DB.onces.filter(o=>o.miembroId===currentUser.miembroId).reduce((s,o)=>s+o.valor,0);
    res.innerHTML=`
      <div class="perfil-stat"><div class="perfil-stat-label">Mis Aportes</div><div class="perfil-stat-value">${fmt(tAp)}</div></div>
      <div class="perfil-stat"><div class="perfil-stat-label">Mis Onces</div><div class="perfil-stat-value">${fmt(tOc)}</div></div>
    `;
  }
}

function guardarPerfil() {
  const nombre=document.getElementById('pf-name').value.trim();
  const pass  =document.getElementById('pf-pass').value;
  const rol   =document.getElementById('pf-rol').value;
  const idx=USUARIOS.findIndex(u=>u.user===currentUser.user);
  if(idx<0){toast('Usuario no encontrado','error');return;}
  USUARIOS[idx].nombre=nombre;
  if(canEditRoles()) { USUARIOS[idx].rol=rol; USUARIOS[idx].admin=rol==='Admin'; }
  if(pass.length>=6) USUARIOS[idx].pass=pass;
  if(!USUARIOS[idx].foto&&currentUser.foto) USUARIOS[idx].foto=currentUser.foto;
  saveUsers();
  currentUser=USUARIOS[idx];
  renderPerfil();
  // Update sidebar name with badge
  const sbNm=document.getElementById('sb-nm');
  if(sbNm){sbNm.innerHTML='';sbNm.appendChild(document.createTextNode(nombre));const vb=document.createElement('span');vb.innerHTML=getRolVerifyBadge(currentUser.rol);if(vb.firstChild)sbNm.appendChild(vb.firstChild);}
  document.getElementById('sb-rl').textContent=currentUser.rol;
  // Update topbar name with badge
  const tbNm=document.getElementById('tb-nm');
  if(tbNm){tbNm.innerHTML='';tbNm.appendChild(document.createTextNode(nombre));const vb2=document.createElement('span');vb2.innerHTML=getRolVerifyBadge(currentUser.rol);if(vb2.firstChild)tbNm.appendChild(vb2.firstChild);}
  // Update dropdown
  document.getElementById('udd-name').textContent=nombre;
  document.getElementById('udd-rol').textContent=currentUser.rol;
  document.getElementById('udd-verify').innerHTML=getRolVerifyBadge(currentUser.rol);
  toast('Perfil actualizado ✓');
}

function uploadFoto(e) {
  const file=e.target.files[0]; if(!file) return;
  if(file.size>5*1024*1024){toast('La foto no puede superar 5MB','error');return;}
  const r=new FileReader();
  r.onload=ev=>{
    const b64=ev.target.result;
    const idx=USUARIOS.findIndex(u=>u.user===currentUser.user);
    if(idx>=0){USUARIOS[idx].foto=b64;currentUser=USUARIOS[idx];saveUsers();}
    function setAvFoto(id){
      const el=document.getElementById(id); if(!el) return;
      el.style.backgroundImage=`url(${b64})`;el.style.backgroundSize='cover';el.style.backgroundPosition='center';el.textContent='';
    }
    setAvFoto('perfil-av-big');setAvFoto('sb-av');setAvFoto('tb-av');
    toast('Foto actualizada ✓');
  };
  r.readAsDataURL(file);
}

// ── UPLOAD EVIDENCIAS ──
function previewUpload(e,icoId,txtId,prevId) {
  const file=e.target.files[0]; if(!file) return;
  if(file.size>8*1024*1024){toast('Archivo máx. 8MB','error');return;}
  if(file.type.startsWith('image/')){
    const r=new FileReader();
    r.onload=ev=>{
      uploadedFiles[prevId]=ev.target.result;
      const img=document.getElementById(prevId);
      if(img){img.src=ev.target.result;img.style.display='block';}
      const ico=document.getElementById(icoId);if(ico)ico.textContent='✓';
      const txt=document.getElementById(txtId);if(txt)txt.textContent=file.name;
    };
    r.readAsDataURL(file);
  } else {
    const r=new FileReader();
    r.onload=ev=>{uploadedFiles[prevId]=ev.target.result;};
    r.readAsDataURL(file);
    const ico=document.getElementById(icoId);if(ico)ico.textContent='';
    const txt=document.getElementById(txtId);if(txt)txt.textContent=file.name;
  }
}

function resetUpload(icoId,txtId,prevId,icoTxt,descTxt) {
  const ico=document.getElementById(icoId);if(ico)ico.textContent=icoTxt;
  const txt=document.getElementById(txtId);if(txt)txt.textContent=descTxt;
  const prv=document.getElementById(prevId);if(prv){prv.src='';prv.style.display='none';}
}

function verFoto(foto, titulo) {
  if(!foto){toast('Sin evidencia adjunta','error');return;}
  _fotoActiva=foto;
  const cont=document.getElementById('ev-content');
  const ttl=document.getElementById('ev-ttl');
  const dlBtn=document.getElementById('ev-download-btn');
  if(ttl) ttl.textContent=(titulo||'Evidencia');
  if(cont){
    if(foto.startsWith('data:image')){
      cont.innerHTML=`<img src="${foto}" style="max-width:100%;max-height:380px;border-radius:var(--r);box-shadow:var(--s2);cursor:zoom-in" onclick="this.style.maxHeight=this.style.maxHeight==='none'?'380px':'none'">
        <p style="font-size:.73rem;color:var(--muted);margin-top:.4rem">Toca para ampliar</p>`;
    } else {
      cont.innerHTML=`<div style="font-size:3rem"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg></div><p style="color:var(--text2);font-size:.88rem;margin-top:.4rem">Documento adjunto (PDF u otro formato)</p>`;
    }
  }
  if(dlBtn) dlBtn.style.display='inline-flex';
  openM('m-ev');
}

function descargarFoto() {
  if(!_fotoActiva) return;
  const a=document.createElement('a');
  a.href=_fotoActiva;
  a.download='evidencia_fsf_'+Date.now()+'.jpg';
  a.click();
}

// ── REPORTES PDF ──
function genReport(tipo) {
  const out=document.getElementById('rep-out');
  if(!out) return;
  const fecha=new Date().toLocaleDateString('es-CO',{year:'numeric',month:'long',day:'numeric'});
  const hora=new Date().toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'});

  const logoHtml=`<div class="pr-logo-hex">FSF</div>`;

  const header=`
    <div class="pr-header">
      <div class="pr-logo">
        ${logoHtml}
        <div class="pr-logo-text">
          <h2>Fondo Solidario Familiar</h2>
          <p>Junta Directiva · Bogotá, Colombia</p>
        </div>
      </div>
      <div class="pr-meta">
        <strong>${getTitulo(tipo)}</strong>
        Generado: ${fecha}, ${hora}
      </div>
    </div>`;

  function getTitulo(t){
    return {aportes:'Reporte de Aportes Mensuales',onces:'Reporte de Pagos de Onces',
      prestamos:'Reporte de Préstamos',pagos:'Reporte de Pagos de Cuotas',
      ahorros:'Ahorro Consolidado',financiero:'Informe Financiero General'}[t]||t;
  }

  let body='';

  if(tipo==='aportes'){
    const total=DB.aportes.reduce((s,a)=>s+a.valor,0);
    // Por miembro
    const resumen=MIEMBROS.map(m=>{
      const val=DB.aportes.filter(a=>a.miembroId===m.id).reduce((s,a)=>s+a.valor,0);
      const meses=DB.aportes.filter(a=>a.miembroId===m.id).length;
      return`<tr><td>${m.nombre}</td><td>${m.rol}</td><td>${meses}</td><td><strong>${fmt(val)}</strong></td></tr>`;
    }).join('');
    body=`
      <div class="pr-section">
        <div class="pr-section-title">Resumen por Miembro</div>
        <table class="pr-table"><thead><tr><th>Miembro</th><th>Cargo</th><th>Meses Pagados</th><th>Total</th></tr></thead>
        <tbody>${resumen}</tbody>
        <tfoot><tr><td colspan="3">TOTAL GENERAL</td><td><strong>${fmt(total)}</strong></td></tr></tfoot></table>
      </div>
      <div class="pr-section">
        <div class="pr-section-title">Detalle Completo (${DB.aportes.length} registros)</div>
        <table class="pr-table"><thead><tr><th>#</th><th>Miembro</th><th>Mes</th><th>Año</th><th>Valor</th><th>Fecha</th><th>Obs.</th></tr></thead>
        <tbody>${DB.aportes.sort((a,b)=>b.fecha.localeCompare(a.fecha)).map((a,i)=>`<tr><td>${i+1}</td><td>${getMiembro(a.miembroId)?.nombre}</td><td>${a.mes}</td><td>${a.año}</td><td>${fmt(a.valor)}</td><td>${formatFecha(a.fecha)}</td><td>${a.obs||'—'}</td></tr>`).join('')}</tbody>
        <tfoot><tr><td colspan="4">TOTAL</td><td colspan="3"><strong>${fmt(total)}</strong></td></tr></tfoot></table>
      </div>`;

  } else if(tipo==='onces'){
    const total=DB.onces.reduce((s,o)=>s+o.valor,0);
    // Tabla rotación anfitrión
    const rotacion=MESES.map((mes,idx)=>{
      const anf=getAnfitrion(mes,2025);
      return`<tr><td>${mes}</td><td>2025</td><td>${anf?.nombre}</td><td>${anf?.rol}</td></tr>`;
    }).join('');
    body=`
      <div class="pr-section">
        <div class="pr-section-title">🔄 Rotación de Anfitrión 2025</div>
        <table class="pr-table"><thead><tr><th>Mes</th><th>Año</th><th>Anfitrión</th><th>Cargo</th></tr></thead>
        <tbody>${rotacion}</tbody></table>
      </div>
      <div class="pr-section">
        <div class="pr-section-title">Pagos de Onces (${DB.onces.length} registros)</div>
        <table class="pr-table"><thead><tr><th>#</th><th>Miembro</th><th>Mes</th><th>Año</th><th>Valor</th><th>Fecha</th></tr></thead>
        <tbody>${DB.onces.sort((a,b)=>b.fecha.localeCompare(a.fecha)).map((o,i)=>`<tr><td>${i+1}</td><td>${getMiembro(o.miembroId)?.nombre}</td><td>${o.mes}</td><td>${o.año}</td><td>${fmt(o.valor)}</td><td>${formatFecha(o.fecha)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><td colspan="4">TOTAL</td><td colspan="2"><strong>${fmt(total)}</strong></td></tr></tfoot></table>
      </div>`;

  } else if(tipo==='prestamos'){
    body=`
      <div class="pr-section">
        <div class="pr-section-title">Préstamos (${DB.prestamos.length} total)</div>
        <table class="pr-table"><thead><tr><th>#</th><th>Miembro</th><th>Fecha</th><th>Monto</th><th>Tasa</th><th>Cuotas</th><th>Cap. Pagado</th><th>Saldo</th><th>Estado</th></tr></thead>
        <tbody>${DB.prestamos.map((p,i)=>{
          const cap=DB.pagos.filter(x=>x.prestamoId===p.id).reduce((s,x)=>s+x.capital,0);
          return`<tr><td>${i+1}</td><td>${getMiembro(p.miembroId)?.nombre}</td><td>${formatFecha(p.fecha)}</td><td>${fmt(p.monto)}</td><td>${p.tasa}%</td><td>${DB.pagos.filter(x=>x.prestamoId===p.id).length}/${p.cuotas}</td><td>${fmt(cap)}</td><td><strong>${fmt(p.monto-cap)}</strong></td><td>${p.estado}</td></tr>`;
        }).join('')}</tbody></table>
      </div>`;

  } else if(tipo==='pagos'){
    const tC=DB.pagos.reduce((s,p)=>s+p.capital,0);
    const tI=DB.pagos.reduce((s,p)=>s+p.interes,0);
    const tT=DB.pagos.reduce((s,p)=>s+p.total,0);
    body=`
      <div class="pr-section">
        <div class="pr-section-title">Pagos de Cuotas (${DB.pagos.length} registros)</div>
        <table class="pr-table"><thead><tr><th>#</th><th>Miembro</th><th>Fecha</th><th>Capital</th><th>Intereses</th><th>Total</th><th>Obs.</th></tr></thead>
        <tbody>${DB.pagos.sort((a,b)=>b.fecha.localeCompare(a.fecha)).map((p,i)=>{
          const pr=DB.prestamos.find(x=>x.id===p.prestamoId);
          return`<tr><td>${i+1}</td><td>${getMiembro(pr?.miembroId)?.nombre||'—'}</td><td>${formatFecha(p.fecha)}</td><td>${fmt(p.capital)}</td><td>${fmt(p.interes)}</td><td><strong>${fmt(p.total)}</strong></td><td>${p.obs||'—'}</td></tr>`;
        }).join('')}</tbody>
        <tfoot><tr><td colspan="3">TOTALES</td><td><strong>${fmt(tC)}</strong></td><td><strong>${fmt(tI)}</strong></td><td><strong>${fmt(tT)}</strong></td><td></td></tr></tfoot></table>
      </div>`;

  } else if(tipo==='ahorros'){
    const años=[2022,2023,2024,2025];
    body=`
      <div class="pr-section">
        <div class="pr-section-title">Ahorro Consolidado por Miembro y Año</div>
        <table class="pr-table">
          <thead>
            <tr><th style="text-align:left">Miembro</th>${años.map(a=>`<th>${a}</th>`).join('')}<th>TOTAL</th></tr>
          </thead>
          <tbody>${MIEMBROS.map(m=>{
            const tots=años.map(año=>
              DB.aportes.filter(a=>a.miembroId===m.id&&a.año===año).reduce((s,a)=>s+a.valor,0)+
              DB.onces.filter(o=>o.miembroId===m.id&&o.año===año).reduce((s,o)=>s+o.valor,0)
            );
            return`<tr><td style="text-align:left">${m.nombre} (${m.rol})</td>${tots.map(t=>`<td>${fmt(t)}</td>`).join('')}<td><strong>${fmt(tots.reduce((s,t)=>s+t,0))}</strong></td></tr>`;
          }).join('')}</tbody>
          <tfoot><tr><td>TOTALES</td>${años.map(año=>{
            const t=MIEMBROS.reduce((s,m)=>s+DB.aportes.filter(a=>a.miembroId===m.id&&a.año===año).reduce((s2,a)=>s2+a.valor,0)+DB.onces.filter(o=>o.miembroId===m.id&&o.año===año).reduce((s2,o)=>s2+o.valor,0),0);
            return`<td><strong>${fmt(t)}</strong></td>`;
          }).join('')}<td>${fmt(MIEMBROS.reduce((s,m)=>s+DB.aportes.filter(a=>a.miembroId===m.id).reduce((s2,a)=>s2+a.valor,0)+DB.onces.filter(o=>o.miembroId===m.id).reduce((s2,o)=>s2+o.valor,0),0))}</td></tr></tfoot>
        </table>
      </div>`;

  } else if(tipo==='financiero'){
    const tAp=DB.aportes.reduce((s,a)=>s+a.valor,0);
    const tOc=DB.onces.reduce((s,o)=>s+o.valor,0);
    const tInt=DB.pagos.reduce((s,p)=>s+p.interes,0);
    const presAct=DB.prestamos.filter(p=>p.estado==='activo');
    const tPrAct=presAct.reduce((s,p)=>s+p.monto,0);
    const capAct=DB.pagos.filter(pg=>presAct.some(pr=>pr.id===pg.prestamoId)).reduce((s,p)=>s+p.capital,0);
    const capTodo=DB.pagos.reduce((s,p)=>s+p.capital,0);
    const saldoPend=tPrAct-capAct;
    const ing=tAp+tOc+tInt;
    const saldoDisp=ing-saldoPend;
    body=`
      <div class="pr-section">
        <div class="pr-section-title">Resumen Financiero General</div>
        <div class="pr-summary-grid">
          <div class="pr-summary-box">
            <strong>INGRESOS ACUMULADOS</strong>
            <table class="pr-table" style="font-size:.82rem"><tbody>
              <tr><td>Aportes mensuales</td><td style="text-align:right"><strong>${fmt(tAp)}</strong></td></tr>
              <tr><td>Onces</td><td style="text-align:right"><strong>${fmt(tOc)}</strong></td></tr>
              <tr><td>Intereses cobrados</td><td style="text-align:right"><strong style="color:var(--amber)">${fmt(tInt)}</strong></td></tr>
              <tr style="border-top:2px solid var(--border)"><td><strong>TOTAL INGRESOS</strong></td><td style="text-align:right"><strong style="color:var(--green)">${fmt(ing)}</strong></td></tr>
            </tbody></table>
          </div>
          <div class="pr-summary-box">
            <strong>CARTERA DE PRÉSTAMOS</strong>
            <table class="pr-table" style="font-size:.82rem"><tbody>
              <tr><td>Total desembolsado (histórico)</td><td style="text-align:right"><strong>${fmt(DB.prestamos.reduce((s,p)=>s+p.monto,0))}</strong></td></tr>
              <tr><td>Capital recuperado (pagos)</td><td style="text-align:right"><strong>${fmt(capTodo)}</strong></td></tr>
              <tr><td>Saldo activo pendiente</td><td style="text-align:right"><strong style="color:var(--red)">${fmt(saldoPend)}</strong></td></tr>
              <tr style="border-top:2px solid var(--border)"><td><strong>SALDO DISPONIBLE</strong></td><td style="text-align:right"><strong style="color:var(--green)">${fmt(saldoDisp)}</strong></td></tr>
            </tbody></table>
          </div>
        </div>
      </div>
      <div class="pr-section">
        <div class="pr-section-title">Estado por Miembro</div>
        <table class="pr-table"><thead><tr><th>Miembro</th><th>Cargo</th><th>Aportes</th><th>Onces</th><th>Total Pagado</th><th>Préstamos Activos</th></tr></thead>
        <tbody>${MIEMBROS.map(m=>{
          const ap=DB.aportes.filter(a=>a.miembroId===m.id).reduce((s,a)=>s+a.valor,0);
          const oc=DB.onces.filter(o=>o.miembroId===m.id).reduce((s,o)=>s+o.valor,0);
          const prN=DB.prestamos.filter(p=>p.miembroId===m.id&&p.estado==='activo').length;
          return`<tr><td>${m.nombre}</td><td>${m.rol}</td><td>${fmt(ap)}</td><td>${fmt(oc)}</td><td><strong>${fmt(ap+oc)}</strong></td><td>${prN>0?prN+' activo(s)':'Ninguno'}</td></tr>`;
        }).join('')}</tbody></table>
      </div>`;
  }

  const footer=`
    <div class="pr-footer">
      <span>Fondo Solidario Familiar — Documento generado automáticamente</span>
      <span>${fecha}</span>
    </div>`;

  out.innerHTML=`<div class="print-area">
    ${header}${body}${footer}
    <div class="pr-actions">
      <button class="btn-p" onclick="window.print()"><svg style="display:inline;vertical-align:middle;margin-right:.4rem" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>Imprimir / Guardar PDF</button>
      <button class="btn-s" onclick="document.getElementById('rep-out').innerHTML=''">Cerrar</button>
    </div>
  </div>`;
  out.scrollIntoView({behavior:'smooth',block:'start'});
}

// ── VERIFICACIÓN POR ROL ──
function getRolVerifyBadge(rol) {
  if (!rol) return '';
  const r = rol.toLowerCase();
  const badge = (cls, label) => `<span class="verify-wrap ${cls}" title="${label} · Aportes $15.000/mes"><svg class="verify-badge" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z"/><path d="M9 12l2 2 4-4" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg><span class="verify-tooltip"><strong>✅ Usuario verificado</strong><br>${label}<br><span style="color:#FCD34D">Aporte: $15.000/mes</span></span></span>`;
  if (r === 'admin' || r === 'presidenta') return badge('verify-gold', 'Administradora verificada');
  if (r === 'tesorera' || r === 'secretaria' || r === 'fiscal') return badge('verify-blue', 'Directiva verificada');
  if (r === 'observador' || r === 'asesor') return badge('verify-gray', 'Colaborador verificado');
  return '';
}

// ── TOPBAR DROPDOWN ──
function toggleUserDropdown() {
  const dd = document.getElementById('user-dropdown');
  const ch = document.getElementById('tb-chevron');
  const open = dd.classList.toggle('open');
  if (ch) ch.style.transform = open ? 'rotate(180deg)' : '';
}

function closeUserDropdown() {
  const dd = document.getElementById('user-dropdown');
  const ch = document.getElementById('tb-chevron');
  dd.classList.remove('open');
  if (ch) ch.style.transform = '';
}

function goFromDropdown(sec) {
  closeUserDropdown();
  const niMap = { perfil:'ni-perfil', usuarios:'ni-usuarios', dashboard:null };
  const niId = niMap[sec];
  const niEl = niId ? document.getElementById(niId) : document.querySelector('.ni');
  go(sec, niEl);
}

document.addEventListener('click', function(e) {
  if (!e.target.closest('#tb-user-chip') && !e.target.closest('#user-dropdown')) {
    closeUserDropdown();
  }
  if (!e.target.closest('#tb-bell-wrap')) {
    closeNotifDropdown();
  }
});

// ── INIT ──
document.addEventListener('DOMContentLoaded', () => {
  loadDB();
  document.getElementById('pg-login').style.display = 'flex';
  document.getElementById('pg-app').style.display   = 'none';
  document.getElementById('pg-login').addEventListener('keydown', e => {
    if (e.key==='Enter') doLogin();
  });
});

// ═══════════════════════════════════════════
// CHAT / MENSAJES
// ═══════════════════════════════════════════

const CHAT_EMOJIS = ['😀','😂','🥰','😊','😎','🤔','😅','🙏','👍','👏','❤️','🔥','✅','⚠️','📌','💡','💰','📋','🏦','☕','📈','🎉','👋','✍️','📞','🤝','💼','📅','🗓️','⏰','🔔','💬','📢','❓','❗','😤','😮','🥳','🫂','💪','🌟','⭐','🚀','📊','📉','🧾','💳','🪙','🏠','🌿'];

let chatDB = { convs: [], msgs: [] };
let activeChatId = null;
let voiceRecorder = null;
let voiceChunks = [];
let voiceBlob = null;
let chatAttachment = null;

// ── NOTIFICATION SYSTEM ──
let _notifList = [];          // { id, convId, from, preview, ts, read }
let _lastSeenMsgTs = 0;       // timestamp of last msg we already knew about
let _audioCtx = null;

function getAudioCtx() {
  if (!_audioCtx) _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  // Resume if suspended (browsers require user gesture)
  if (_audioCtx.state === 'suspended') { _audioCtx.resume().catch(()=>{}); }
  return _audioCtx;
}

function playNotifSound() {
  try {
    const ctx = getAudioCtx();
    // Two-tone "ding" — pleasant and professional
    [[880, 0, 0.12], [1100, 0.1, 0.18]].forEach(([freq, delay, dur]) => {
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = ctx.currentTime + delay;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.start(t); osc.stop(t + dur);
    });
  } catch(e) { /* audio not available */ }
}

function requestNotifPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }
}

function showBrowserNotif(title, body, icon) {
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(title, { body, icon: icon || '', tag: 'fsf-msg', renotify: true });
    } catch(e) {}
  }
}

function addNotif(convId, fromUser, preview) {
  const notif = {
    id: 'n_' + Date.now() + '_' + Math.random().toString(36).slice(2,5),
    convId, from: fromUser, preview, ts: Date.now(), read: false
  };
  _notifList.unshift(notif);
  if (_notifList.length > 50) _notifList = _notifList.slice(0, 50);
  renderNotifDropdown();
  // Ring the bell
  const btn = document.getElementById('tb-bell-btn');
  if (btn) {
    btn.classList.remove('has-notif');
    void btn.offsetWidth; // force reflow for animation restart
    btn.classList.add('has-notif');
  }
  playNotifSound();
  // Browser notification
  const senderName = getChatUserName(fromUser);
  showBrowserNotif(`Mensaje de ${senderName}`, preview, null);
}

function renderNotifDropdown() {
  const list = document.getElementById('notif-dd-list');
  const badge = document.getElementById('tb-bell-badge');
  if (!list || !badge) return;

  const unreadCount = _notifList.filter(n => !n.read).length;
  if (unreadCount > 0) {
    badge.textContent = unreadCount > 9 ? '9+' : unreadCount;
    badge.style.display = 'inline-flex';
  } else {
    badge.style.display = 'none';
  }

  if (!_notifList.length) {
    list.innerHTML = '<div class="notif-dd-empty">Sin notificaciones</div>';
    return;
  }

  list.innerHTML = _notifList.map(n => {
    const color = getChatUserColor(n.from);
    const ini   = getChatUserIni(n.from);
    const name  = getChatUserName(n.from);
    const time  = formatChatTime(n.ts);
    return `<div class="notif-item ${n.read ? '' : 'unread'}" onclick="openNotif('${n.id}','${n.convId}')">
      <div class="notif-av" style="background:${color}">${ini}</div>
      <div class="notif-body">
        <div class="notif-title"><i class="ti ti-message" style="font-size:.75rem;margin-right:.25rem"></i>${name}</div>
        <div class="notif-preview">${escHtml(n.preview||'')}</div>
        <div class="notif-time">${time}</div>
      </div>
      ${n.read ? '' : '<div class="notif-dot"></div>'}
    </div>`;
  }).join('');
}

function openNotif(notifId, convId) {
  // Mark as read
  const n = _notifList.find(x => x.id === notifId);
  if (n) n.read = true;
  renderNotifDropdown();
  closeNotifDropdown();
  // Navigate to chat
  go('chat', document.getElementById('ni-chat'));
  setTimeout(() => openChat(convId), 80);
}

function clearAllNotifs() {
  _notifList = [];
  renderNotifDropdown();
}

function toggleNotifDropdown() {
  const dd = document.getElementById('notif-dropdown');
  if (!dd) return;
  const isOpen = dd.classList.contains('open');
  // Close user dropdown if open
  document.getElementById('user-dropdown')?.classList.remove('open');
  document.getElementById('tb-chevron')?.style && (document.getElementById('tb-chevron').style.transform = '');
  if (isOpen) {
    dd.classList.remove('open');
  } else {
    // Mark all as read when opening
    _notifList.forEach(n => n.read = true);
    renderNotifDropdown();
    dd.classList.add('open');
  }
}

function closeNotifDropdown() {
  document.getElementById('notif-dropdown')?.classList.remove('open');
}

// Poll for new messages every 3 seconds
function startMsgPoller() {
  if (window._msgPollInterval) clearInterval(window._msgPollInterval);
  window._msgPollInterval = setInterval(pollNewMessages, 3000);
}

function stopMsgPoller() {
  if (window._msgPollInterval) { clearInterval(window._msgPollInterval); window._msgPollInterval = null; }
}

function pollNewMessages() {
  if (!currentUser) return;
  const prevChatDB = chatDB;
  loadChatDB();

  const myUser = currentUser.user.trim().toLowerCase();
  // Find messages newer than last known, addressed to me (not sent by me)
  const newMsgs = chatDB.msgs.filter(m => {
    if ((m.from || '').trim().toLowerCase() === myUser) return false; // I sent this
    if (m.ts <= _lastSeenMsgTs) return false; // already seen
    // Is it in a conv I'm part of?
    const conv = chatDB.convs.find(c => c.id === m.convId);
    if (!conv) return false;
    return conv.participants.map(p => p.trim().toLowerCase()).includes(myUser);
  });

  if (newMsgs.length > 0) {
    // Update _lastSeenMsgTs to the newest
    _lastSeenMsgTs = Math.max(...newMsgs.map(m => m.ts));
    // Group by conversation — one notif per conv
    const byConv = {};
    newMsgs.forEach(m => {
      if (!byConv[m.convId]) byConv[m.convId] = [];
      byConv[m.convId].push(m);
    });
    Object.entries(byConv).forEach(([convId, msgs]) => {
      // Don't notify if this conv is currently open and visible
      if (convId === activeChatId && document.visibilityState === 'visible') return;
      const last = msgs[msgs.length - 1];
      const preview = last.text || (last.voice ? '🎤 Nota de voz' : last.attachment ? '📎 Archivo' : 'Mensaje nuevo');
      addNotif(convId, last.from, preview);
    });
    // Refresh chat list badge
    updateChatNavBadge();
    // If chat section is open, refresh list
    if (activeChatId) renderChatMessages(activeChatId);
    renderChatList();
  }
}

function loadChatDB() {
  try {
    const s = localStorage.getItem('fsf_chat_v1');
    if (s) chatDB = JSON.parse(s);
    else chatDB = { convs: [], msgs: [] };
  } catch(e) { chatDB = { convs: [], msgs: [] }; }
}
function saveChatDB() { localStorage.setItem('fsf_chat_v1', JSON.stringify(chatDB)); }

// ── HELPERS ──
function getChatUser(username) {
  return USUARIOS.find(u => u.user === username);
}
function getChatUserIni(username) {
  const u = getChatUser(username);
  if (!u) return '?';
  return (u.nombre||u.user).split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();
}
function getChatUserColor(username) {
  const u = getChatUser(username);
  return u?.color || '#9CA3AF';
}
function getChatUserName(username) {
  const u = getChatUser(username);
  return u?.nombre || username;
}
function getChatUserRol(username) {
  const u = getChatUser(username);
  return u?.rol || '';
}
function otherParticipant(conv) {
  return conv.participants.find(p => p !== currentUser.user);
}
function getConvUnread(conv) {
  return (conv.unread && conv.unread[currentUser.user]) || 0;
}
function convTipoLabel(tipo) {
  const map = { consulta:'Consulta', pqr:'PQR', respuesta:'Respuesta', notificacion:'Notificación', otro:'Otro' };
  return map[tipo] || tipo;
}
function formatChatTime(ts) {
  const d = new Date(ts);
  const now = new Date();
  const diff = now - d;
  if (diff < 60000) return 'ahora';
  if (diff < 3600000) return Math.floor(diff/60000)+'m';
  if (diff < 86400000) return d.toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'});
  return d.toLocaleDateString('es-CO',{day:'numeric',month:'short'});
}
function formatChatFull(ts) {
  return new Date(ts).toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'});
}
function formatChatDay(ts) {
  const d = new Date(ts), now = new Date();
  const diff = Math.floor((now - d)/86400000);
  if (diff === 0) return 'Hoy';
  if (diff === 1) return 'Ayer';
  return d.toLocaleDateString('es-CO',{weekday:'long',day:'numeric',month:'long'});
}

// ── RENDER CHAT LIST ──
function renderChatList(filter='') {
  loadChatDB();
  const el = document.getElementById('chat-list'); if (!el) return;
  const myConvs = chatDB.convs
    .filter(c => c.participants.includes(currentUser.user))
    .filter(c => {
      if (!filter) return true;
      const other = otherParticipant(c);
      return getChatUserName(other).toLowerCase().includes(filter.toLowerCase());
    })
    .sort((a,b) => (b.lastMsgTs||b.createdAt) - (a.lastMsgTs||a.createdAt));

  if (!myConvs.length) {
    el.innerHTML = `<div style="padding:2rem 1rem;text-align:center;color:var(--muted);font-size:.8rem">Sin conversaciones aún.<br>Pulsa <b>+</b> para iniciar una.</div>`;
    return;
  }

  el.innerHTML = myConvs.map(c => {
    const other = otherParticipant(c);
    const unread = getConvUnread(c);
    const ini = getChatUserIni(other);
    const color = getChatUserColor(other);
    const name = getChatUserName(other);
    const preview = c.lastMsgPreview || 'Inicia la conversación';
    const time = c.lastMsgTs ? formatChatTime(c.lastMsgTs) : '';
    return `<div class="chat-list-item ${activeChatId===c.id?'active':''} ${unread>0?'unread':''}" onclick="openChat('${c.id}')">
      <div class="cli-av" style="background:${color}">${ini}</div>
      <div class="cli-body">
        <div class="cli-top">
          <span class="cli-name">${name} ${getRolVerifyBadge(getChatUserRol(other))}</span>
          <span class="cli-time">${time}</span>
        </div>
        <div class="cli-preview">${preview}</div>
        <span class="cli-tipo">${convTipoLabel(c.tipo)}</span>
      </div>
      ${unread > 0 ? `<div class="cli-unread-dot"></div>` : ''}
    </div>`;
  }).join('');

  // Total unread badge in nav
  const totalUnread = chatDB.convs
    .filter(c=>c.participants.includes(currentUser.user))
    .reduce((s,c)=>s+getConvUnread(c),0);
  const nb = document.getElementById('chat-nav-unread');
  if (nb) { nb.textContent = totalUnread||''; nb.style.display = totalUnread>0?'inline-flex':'none'; }
}

function filterChatList() {
  renderChatList(document.getElementById('chat-search')?.value || '');
}

// ── OPEN CHAT ──
function openChat(convId) {
  loadChatDB();
  activeChatId = convId;
  const conv = chatDB.convs.find(c=>c.id===convId); if (!conv) return;

  // Mark as read
  if (conv.unread) conv.unread[currentUser.user] = 0;
  saveChatDB();

  const other = otherParticipant(conv);
  const color = getChatUserColor(other);
  const name  = getChatUserName(other);
  const rol   = getChatUserRol(other);
  const ini   = getChatUserIni(other);

  // Header
  const hAv = document.getElementById('chat-header-av');
  if (hAv) { hAv.style.background = color; hAv.textContent = ini; }
  const hNm = document.getElementById('chat-header-name');
  if (hNm) { hNm.innerHTML = name + ' ' + getRolVerifyBadge(rol); }
  const hRl = document.getElementById('chat-header-rol');
  if (hRl) hRl.textContent = rol;
  const hTp = document.getElementById('chat-header-topic');
  if (hTp) hTp.textContent = convTipoLabel(conv.tipo);

  document.getElementById('chat-empty-screen').style.display = 'none';
  document.getElementById('chat-header').style.display = 'flex';
  document.getElementById('chat-messages').style.display = 'flex';
  document.getElementById('chat-input-bar').style.display = 'block';

  // Mobile: hide sidebar
  const sb = document.getElementById('chat-sidebar');
  if (window.innerWidth <= 760) sb.classList.add('hidden');

  renderChatMessages(convId);
  renderChatList();
}

function closeChatPanel() {
  document.getElementById('chat-sidebar').classList.remove('hidden');
  activeChatId = null;
  document.getElementById('chat-empty-screen').style.display = 'flex';
  document.getElementById('chat-header').style.display = 'none';
  document.getElementById('chat-messages').style.display = 'none';
  document.getElementById('chat-input-bar').style.display = 'none';
}

// ── RENDER MESSAGES ──
function renderChatMessages(convId) {
  const el = document.getElementById('chat-messages'); if (!el) return;
  const msgs = chatDB.msgs.filter(m=>m.convId===convId).sort((a,b)=>a.ts-b.ts);

  if (!msgs.length) {
    el.innerHTML = '<div style="text-align:center;color:var(--muted);font-size:.78rem;padding:1.5rem">Sé el primero en escribir 👋</div>';
    return;
  }

  let html = '';
  let lastDay = '';
  msgs.forEach(msg => {
    const day = formatChatDay(msg.ts);
    if (day !== lastDay) {
      html += `<div class="chat-day-sep">${day}</div>`;
      lastDay = day;
    }
    const isMe = msg.from === currentUser.user;
    const wrap = isMe ? 'me' : 'them';
    const ini = getChatUserIni(msg.from);
    const color = getChatUserColor(msg.from);
    const time = formatChatFull(msg.ts);

    let content = '';
    if (msg.text) content += `<span>${escHtml(msg.text)}</span>`;
    if (msg.attachment) {
      const att = msg.attachment;
      if (att.type === 'image') {
        content += `<img class="bubble-img" src="${att.data}" alt="${att.name}" onclick="openImgViewer('${att.data}')">`;
      } else if (att.type === 'video') {
        content += `<video class="bubble-video" src="${att.data}" controls></video>`;
      } else {
        content += `<a class="bubble-file" href="${att.data}" download="${att.name}">
          <i class="ti ti-file" style="font-size:1.3rem"></i>
          <span class="bubble-file-name">${att.name}</span>
        </a>`;
      }
    }
    if (msg.voice) {
      content += `<div class="bubble-voice">
        <button class="bubble-voice-btn" onclick="playVoiceMsg('${msg.id}')"><i class="ti ti-player-play" id="vplay-${msg.id}"></i></button>
        <div class="bubble-voice-bar"><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>
        <span class="bubble-voice-dur">${msg.voiceDur||'0:00'}</span>
      </div>`;
    }
    content += `<span class="bubble-time">${time}</span>`;

    html += `<div class="chat-bubble-wrap ${wrap}">
      <div class="bubble-av" style="background:${color}">${ini}</div>
      <div class="chat-bubble">${content}</div>
    </div>`;
  });

  el.innerHTML = html;
  el.scrollTop = el.scrollHeight;
}

function escHtml(t) {
  return t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br>');
}

// ── SEND MESSAGE ──
function sendChatMessage() {
  if (!activeChatId) return;
  const ta = document.getElementById('chat-textarea');
  const text = ta?.value.trim();
  if (!text && !chatAttachment && !voiceBlob) return;

  loadChatDB();
  const ts = Date.now();
  const msgId = 'msg_' + ts + '_' + Math.random().toString(36).slice(2,6);

  const msg = { id: msgId, convId: activeChatId, from: currentUser.user, ts };
  if (text) msg.text = text;
  if (chatAttachment) msg.attachment = chatAttachment;
  if (voiceBlob) {
    msg.voice = true;
    msg.voiceDur = voiceBlob._dur || '0:00';
    const _vBlob = voiceBlob;
    voiceBlob = null;
    clearChatInput(ta);
    // Store as base64 async
    const reader = new FileReader();
    reader.onload = ev => {
      msg.voiceData = ev.target.result;
      chatDB.msgs.push(msg);
      finalizeMsg(msg.convId, '🎤 Nota de voz (' + (msg.voiceDur||'0:00') + ')');
    };
    reader.readAsDataURL(_vBlob);
    return;
  }

  chatDB.msgs.push(msg);
  const preview = text || (chatAttachment ? '📎 Archivo adjunto' : '');
  finalizeMsg(activeChatId, preview);
  clearChatInput(ta);
}

function finalizeMsg(convId, preview) {
  const conv = chatDB.convs.find(c=>c.id===convId); if (!conv) return;
  conv.lastMsgPreview = preview;
  conv.lastMsgTs = Date.now();
  // Mark unread for other participant
  const other = otherParticipant(conv);
  if (!conv.unread) conv.unread = {};
  conv.unread[other] = (conv.unread[other]||0) + 1;
  saveChatDB();
  renderChatMessages(convId);
  renderChatList();
}

function clearChatInput(ta) {
  if (ta) { ta.value = ''; ta.style.height = ''; }
  chatAttachment = null;
  voiceBlob = null;
  const ap = document.getElementById('chat-attach-preview'); if (ap) ap.style.display='none';
  const vp = document.getElementById('chat-voice-preview'); if (vp) vp.style.display='none';
}

function chatKeyDown(e) {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChatMessage(); }
}
function autoResizeTextarea(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 120) + 'px';
}

// ── NEW CHAT ──
function openNewChat() {
  loadChatDB();
  const others = USUARIOS.filter(u => u.user !== currentUser.user && u.estado !== 'inactivo');
  const list = document.getElementById('newchat-user-list'); if (!list) return;
  list.innerHTML = others.map(u => {
    const ini = (u.nombre||u.user).split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();
    return `<div class="newchat-user-item" data-user="${u.user}" onclick="selectNewChatUser(this,'${u.user}')">
      <div class="newchat-user-av" style="background:${u.color||'#9CA3AF'}">${ini}</div>
      <div>
        <div class="newchat-user-name">${u.nombre||u.user} ${getRolVerifyBadge(u.rol)}</div>
        <div class="newchat-user-rol">${u.rol}</div>
      </div>
    </div>`;
  }).join('');
  document.getElementById('newchat-msg').value = '';
  openM('m-newchat');
}

function selectNewChatUser(el, user) {
  document.querySelectorAll('.newchat-user-item').forEach(i=>i.classList.remove('selected'));
  el.classList.add('selected');
}

function createNewChat() {
  const selected = document.querySelector('.newchat-user-item.selected');
  if (!selected) { toast('Selecciona un destinatario','error'); return; }
  const targetUser = selected.dataset.user;
  const tipo = document.getElementById('newchat-tipo').value;
  const text = document.getElementById('newchat-msg').value.trim();
  if (!text) { toast('Escribe un mensaje inicial','error'); return; }

  loadChatDB();
  // Check if conversation already exists between these two users
  let conv = chatDB.convs.find(c =>
    c.participants.includes(currentUser.user) && c.participants.includes(targetUser) && c.tipo === tipo
  );

  if (!conv) {
    conv = {
      id: 'conv_' + Date.now(),
      participants: [currentUser.user, targetUser],
      tipo, createdAt: Date.now(),
      unread: { [targetUser]: 1 },
      lastMsgPreview: text, lastMsgTs: Date.now()
    };
    chatDB.convs.push(conv);
  }

  const msg = { id: 'msg_'+Date.now(), convId: conv.id, from: currentUser.user, text, ts: Date.now() };
  chatDB.msgs.push(msg);
  conv.lastMsgPreview = text;
  conv.lastMsgTs = Date.now();
  if (!conv.unread) conv.unread = {};
  conv.unread[targetUser] = (conv.unread[targetUser]||0)+1;
  saveChatDB();

  closeM('m-newchat');
  // Navigate to chat section and open conversation
  go('chat', document.getElementById('ni-chat'));
  renderChatList();
  setTimeout(() => openChat(conv.id), 80);
  toast('Conversación iniciada ✓');
}

// ── EMOJI PICKER ──
function toggleEmojiPicker() {
  const ep = document.getElementById('chat-emoji-picker');
  if (!ep) return;
  const visible = ep.style.display !== 'none';
  if (visible) { ep.style.display='none'; return; }
  // Populate on first open
  if (!document.getElementById('chat-emoji-grid').children.length) {
    document.getElementById('chat-emoji-grid').innerHTML =
      CHAT_EMOJIS.map(e=>`<span onclick="insertEmoji('${e}')">${e}</span>`).join('');
  }
  ep.style.display = 'block';
}
function insertEmoji(e) {
  const ta = document.getElementById('chat-textarea'); if (!ta) return;
  const pos = ta.selectionStart;
  ta.value = ta.value.slice(0,pos) + e + ta.value.slice(pos);
  ta.focus();
  ta.setSelectionRange(pos+e.length, pos+e.length);
  document.getElementById('chat-emoji-picker').style.display='none';
}

// ── ATTACH FILE ──
function attachFile(e) {
  const file = e.target.files[0]; if (!file) return;
  if (file.size > 20*1024*1024) { toast('Archivo máx. 20MB','error'); return; }
  const reader = new FileReader();
  reader.onload = ev => {
    const data = ev.target.result;
    let type = 'file';
    if (file.type.startsWith('image/')) type = 'image';
    else if (file.type.startsWith('video/')) type = 'video';
    chatAttachment = { type, data, name: file.name, mime: file.type };
    // Preview
    const ap = document.getElementById('chat-attach-preview');
    if (ap) {
      let prev = '';
      if (type === 'image') prev = `<img class="cap-thumb" src="${data}">`;
      else if (type === 'video') prev = `<i class="ti ti-video" style="font-size:1.3rem;color:var(--blue2)"></i>`;
      else prev = `<i class="ti ti-file" style="font-size:1.3rem;color:var(--amber)"></i>`;
      ap.innerHTML = `<div class="cap-item">${prev}<span>${file.name}</span></div>
        <button class="cap-remove" onclick="removeAttachment()"><i class="ti ti-x"></i></button>`;
      ap.style.display = 'flex';
    }
  };
  reader.readAsDataURL(file);
  e.target.value = '';
}
function removeAttachment() {
  chatAttachment = null;
  const ap = document.getElementById('chat-attach-preview');
  if (ap) ap.style.display = 'none';
}

// ── VOICE NOTES ──
function startVoice() {
  if (!navigator.mediaDevices) { toast('Micrófono no disponible en este dispositivo','error'); return; }
  navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
    voiceChunks = [];
    voiceRecorder = new MediaRecorder(stream);
    voiceRecorder.ondataavailable = e => voiceChunks.push(e.data);
    voiceRecorder.onstop = () => {
      voiceBlob = new Blob(voiceChunks, { type: 'audio/webm' });
      voiceBlob._dur = '0:' + String(Math.round(voiceChunks.length)).padStart(2,'0');
      stream.getTracks().forEach(t=>t.stop());
      const vp = document.getElementById('chat-voice-preview');
      if (vp) vp.style.display = 'flex';
      document.getElementById('chat-voice-btn').classList.remove('recording');
    };
    voiceRecorder.start(100);
    document.getElementById('chat-voice-btn').classList.add('recording');
  }).catch(() => toast('No se pudo acceder al micrófono','error'));
}
function stopVoice() {
  if (voiceRecorder && voiceRecorder.state !== 'inactive') voiceRecorder.stop();
}
function playVoicePreview() {
  if (!voiceBlob) return;
  const url = URL.createObjectURL(voiceBlob);
  const a = new Audio(url); a.play();
}
function discardVoice() {
  voiceBlob = null; voiceChunks = [];
  const vp = document.getElementById('chat-voice-preview');
  if (vp) vp.style.display = 'none';
}
function playVoiceMsg(msgId) {
  const msg = chatDB.msgs.find(m=>m.id===msgId); if (!msg||!msg.voiceData) return;
  const a = new Audio(msg.voiceData); a.play();
}

// ── IMAGE VIEWER ──
function openImgViewer(src) {
  const ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.88);z-index:9999;display:flex;align-items:center;justify-content:center;cursor:zoom-out';
  ov.onclick = () => ov.remove();
  const img = document.createElement('img');
  img.src = src;
  img.style.cssText = 'max-width:95vw;max-height:93vh;border-radius:10px;box-shadow:0 8px 40px rgba(0,0,0,.6)';
  ov.appendChild(img);
  document.body.appendChild(ov);
}

// ── INIT CHAT (called from go()) ──
function initChatSection() {
  loadChatDB();
  renderChatList();
  // If re-entering, reset panel
  if (!activeChatId) {
    document.getElementById('chat-empty-screen').style.display='flex';
    document.getElementById('chat-header').style.display='none';
    document.getElementById('chat-messages').style.display='none';
    document.getElementById('chat-input-bar').style.display='none';
  }
}

// ═══════════════════════════════════════════
// NUEVAS FUNCIONALIDADES v4
// ═══════════════════════════════════════════

// ── CORRECCIÓN AUDIO: grabar con MediaRecorder y guardar como base64 real ──
// (reemplaza startVoice / stopVoice con versión que realmente captura)
(function patchVoice() {
  // Sobrescribimos startVoice
  window.startVoice = function() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast('Micrófono no disponible en este dispositivo/navegador','error'); return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
      voiceChunks = [];
      let mimeType = 'audio/webm;codecs=opus';
      if (!MediaRecorder.isTypeSupported(mimeType)) mimeType = 'audio/webm';
      if (!MediaRecorder.isTypeSupported(mimeType)) mimeType = 'audio/ogg;codecs=opus';
      if (!MediaRecorder.isTypeSupported(mimeType)) mimeType = '';
      voiceRecorder = mimeType ? new MediaRecorder(stream, {mimeType}) : new MediaRecorder(stream);
      voiceRecorder._startTime = Date.now();
      voiceRecorder.ondataavailable = e => { if (e.data && e.data.size > 0) voiceChunks.push(e.data); };
      voiceRecorder.onstop = () => {
        const dur = Math.round((Date.now() - voiceRecorder._startTime) / 1000);
        const mins = Math.floor(dur/60), secs = dur%60;
        const durStr = `${mins}:${String(secs).padStart(2,'0')}`;
        const mime = voiceRecorder.mimeType || 'audio/webm';
        voiceBlob = new Blob(voiceChunks, { type: mime });
        voiceBlob._dur = durStr;
        stream.getTracks().forEach(t=>t.stop());
        const vp = document.getElementById('chat-voice-preview');
        if (vp) {
          vp.style.display = 'flex';
          const durEl = vp.querySelector('.voice-preview-dur');
          if (durEl) durEl.textContent = durStr;
        }
        document.getElementById('chat-voice-btn').classList.remove('recording');
        toast('Nota de voz lista — pulsa enviar 🎤');
      };
      voiceRecorder.start(200);
      document.getElementById('chat-voice-btn').classList.add('recording');
      toast('Grabando... suelta para detener 🔴');
    }).catch(err => {
      console.error('Mic error:', err);
      toast('No se pudo acceder al micrófono. Permite el permiso en el navegador.','error');
    });
  };

  window.stopVoice = function() {
    if (voiceRecorder && voiceRecorder.state === 'recording') {
      voiceRecorder.stop();
    }
  };

  window.playVoicePreview = function() {
    if (!voiceBlob) return;
    try {
      const url = URL.createObjectURL(voiceBlob);
      const a = new Audio(url);
      a.onended = () => URL.revokeObjectURL(url);
      a.play();
    } catch(e) { toast('No se pudo reproducir','error'); }
  };

  window.playVoiceMsg = function(msgId) {
    const msg = chatDB.msgs.find(m=>m.id===msgId);
    if (!msg || !msg.voiceData) { toast('Audio no disponible','error'); return; }
    try {
      const a = new Audio(msg.voiceData);
      const btn = document.getElementById('vplay-'+msgId);
      if (btn) btn.className = 'ti ti-player-pause';
      a.onended = () => { if (btn) btn.className = 'ti ti-player-play'; };
      a.play();
    } catch(e) { toast('No se pudo reproducir el audio','error'); }
  };
})();

// ── CORRECCIÓN CHAT: nombre del remitente correcto ──
// El mensaje muestra el nombre del REMITENTE real, no del usuario logueado
// (ya estaba correcto en getChatUserIni/getChatUserName — el bug era en renderChatMessages)
// Parchamos renderChatMessages para que muestre correctamente quién envió
(function patchRenderChatMessages() {
  window.renderChatMessages = function(convId) {
    const el = document.getElementById('chat-messages'); if (!el) return;
    const msgs = chatDB.msgs.filter(m=>m.convId===convId).sort((a,b)=>a.ts-b.ts);

    if (!msgs.length) {
      el.innerHTML = '<div style="text-align:center;color:var(--muted);font-size:.78rem;padding:1.5rem">Sé la primera en escribir 👋</div>';
      return;
    }

    let html = '';
    let lastDay = '';
    msgs.forEach(msg => {
      const day = formatChatDay(msg.ts);
      if (day !== lastDay) {
        html += `<div class="chat-day-sep">${day}</div>`;
        lastDay = day;
      }
      // CORRECCIÓN: isMe basado en msg.from === currentUser.user (exacto)
      const isMe = (msg.from || '').trim().toLowerCase() === (currentUser.user || '').trim().toLowerCase();
      const wrap = isMe ? 'me' : 'them';
      // CORRECCIÓN: mostrar nombre/ini/color del REMITENTE real
      const senderUser = USUARIOS.find(u => (u.user||'').trim().toLowerCase() === (msg.from||'').trim().toLowerCase());
      const senderIni = senderUser ? (senderUser.nombre||senderUser.user).split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase() : '?';
      const senderColor = senderUser?.color || '#9CA3AF';
      const senderName = senderUser?.nombre || msg.from || '?';
      const time = formatChatFull(msg.ts);

      let content = '';
      if (!isMe) {
        // Mostrar nombre del remitente encima del bubble (para grupos/claridad)
        content += `<div class="bubble-sender-name" style="font-size:.68rem;color:var(--muted);margin-bottom:.15rem;padding-left:.1rem">${senderName}</div>`;
      }
      if (msg.text) content += `<span>${escHtml(msg.text)}</span>`;
      if (msg.attachment) {
        const att = msg.attachment;
        if (att.type === 'image') {
          content += `<img class="bubble-img" src="${att.data}" alt="${att.name}" onclick="openImgViewer('${att.data}')">`;
        } else if (att.type === 'video') {
          content += `<video class="bubble-video" src="${att.data}" controls></video>`;
        } else {
          content += `<a class="bubble-file" href="${att.data}" download="${att.name}">
            <i class="ti ti-file" style="font-size:1.3rem"></i>
            <span class="bubble-file-name">${att.name}</span>
          </a>`;
        }
      }
      if (msg.voice) {
        content += `<div class="bubble-voice">
          <button class="bubble-voice-btn" onclick="playVoiceMsg('${msg.id}')"><i class="ti ti-player-play" id="vplay-${msg.id}"></i></button>
          <div class="bubble-voice-bar"><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>
          <span class="bubble-voice-dur">${msg.voiceDur||'0:00'}</span>
        </div>`;
      }
      content += `<span class="bubble-time">${time}</span>`;

      html += `<div class="chat-bubble-wrap ${wrap}">
        <div class="bubble-av" style="background:${senderColor}" title="${senderName}">${senderIni}</div>
        <div class="chat-bubble">${content}</div>
      </div>`;
    });

    el.innerHTML = html;
    el.scrollTop = el.scrollHeight;
  };
})();

// ── CORRECCIÓN ONCES: anfitrión NO paga, los demás sí (15.000 c/u) ──
// Lógica: el anfitrión del mes no coloca nada. Los otros 3 pagan 15.000 c/u.
// Si alguien no asiste, debe pagar igual.
const ONCES_VALOR_POR_MIEMBRO = 15000;

function getOncesResumenMes(mes, año) {
  const anf = getAnfitrion(mes, año);
  const pagantes = MIEMBROS.filter(m => m.id !== anf.id); // todos menos anfitrión
  const pagosEste = DB.onces.filter(o => o.mes === mes && o.año === año);
  const totalEsperado = pagantes.length * ONCES_VALOR_POR_MIEMBRO;
  const totalRecaudado = pagosEste.reduce((s,o) => s+(o.valor||0), 0);
  return { anf, pagantes, pagosEste, totalEsperado, totalRecaudado };
}

// ── CORRECCIÓN PRÉSTAMOS: cálculo exacto de interés sobre saldo ──
// Interés = saldo_pendiente * tasa/100 (sobre saldo real, no monto inicial)
function calcInteresCuota(prestamoId) {
  const p = DB.prestamos.find(x => x.id === prestamoId);
  if (!p) return 0;
  const capPag = DB.pagos.filter(x=>x.prestamoId===prestamoId).reduce((s,x)=>s+(x.capital||0),0);
  const saldo = p.monto - capPag;
  return Math.round(saldo * (p.tasa / 100));
}

// ── LABEL DE FECHA EN REGISTROS ──
function getLabelFechaRegistros() {
  const hoy = new Date();
  return `Registros hasta: ${hoy.toLocaleDateString('es-CO',{day:'numeric',month:'long',year:'numeric'})}`;
}

// ── SECCIÓN MOMENTOS / RECUERDOS (estilo post FB) ──
let momentosDB = { posts: [] };

function loadMomentosDB() {
  try {
    const s = localStorage.getItem('fsf_momentos_v1');
    momentosDB = s ? JSON.parse(s) : { posts: [] };
  } catch(e) { momentosDB = { posts: [] }; }
}
function saveMomentosDB() { localStorage.setItem('fsf_momentos_v1', JSON.stringify(momentosDB)); }

function initMomentos() {
  loadMomentosDB();
  renderMomentos();
}

function renderMomentos() {
  loadMomentosDB();
  const el = document.getElementById('momentos-feed'); if (!el) return;
  const posts = [...momentosDB.posts].sort((a,b)=>b.ts-a.ts);
  if (!posts.length) {
    el.innerHTML = `<div class="momento-empty"><i class="ti ti-photo" style="font-size:2.5rem;color:var(--muted)"></i><p>Aún no hay recuerdos. ¡Sé la primera en publicar! 🌟</p></div>`;
    return;
  }
  el.innerHTML = posts.map(p => renderPostCard(p)).join('');
}

function renderPostCard(p) {
  const autor = USUARIOS.find(u => u.user === p.autor);
  const ini = autor ? (autor.nombre||autor.user).split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase() : '?';
  const color = autor?.color || '#9CA3AF';
  const nombre = autor?.nombre || p.autor || '?';
  const fecha = new Date(p.ts).toLocaleDateString('es-CO',{weekday:'short',day:'numeric',month:'short',year:'numeric'});
  const hora = new Date(p.ts).toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'});
  const corazones = p.corazones || {};
  const totalCorazones = Object.keys(corazones).length;
  const yoDiCorazon = corazones[currentUser?.user] === true;

  let mediaHtml = '';
  if (p.imagen) {
    mediaHtml = `<img class="post-img" src="${p.imagen}" alt="Momento">`;
  }
  if (p.video) {
    mediaHtml = `<video class="post-video" src="${p.video}" controls playsinline></video>`;
  }

  const comentariosHtml = (p.comentarios||[]).map(c => {
    const ca = USUARIOS.find(u=>u.user===c.autor);
    const cIni = ca ? (ca.nombre||ca.user).split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase() : '?';
    const cColor = ca?.color || '#9CA3AF';
    const cNom = ca?.nombre || c.autor;
    return `<div class="post-comment">
      <div class="post-comment-av" style="background:${cColor}">${cIni}</div>
      <div class="post-comment-body">
        <span class="post-comment-autor">${cNom}</span>
        <span class="post-comment-txt">${escHtml(c.texto)}</span>
        <span class="post-comment-time">${new Date(c.ts).toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'})}</span>
      </div>
    </div>`;
  }).join('');

  return `<div class="post-card" id="post-${p.id}">
    <div class="post-header">
      <div class="post-av" style="background:${color}">${ini}</div>
      <div class="post-meta">
        <div class="post-autor">${nombre} ${getRolVerifyBadge(autor?.rol||'')}</div>
        <div class="post-fecha"><i class="ti ti-calendar" style="font-size:.7rem;margin-right:.2rem"></i>${fecha} · ${hora}</div>
      </div>
      ${(currentUser && (currentUser.user === p.autor || isAdmin())) ?
        `<button class="post-del-btn" onclick="deletePost('${p.id}')" title="Eliminar"><i class="ti ti-trash"></i></button>` : ''}
    </div>
    ${p.texto ? `<div class="post-texto">${escHtml(p.texto)}</div>` : ''}
    ${mediaHtml}
    <div class="post-actions">
      <button class="post-btn-corazon ${yoDiCorazon?'activo':''}" onclick="toggleCorazon('${p.id}')">
        <i class="ti ti-heart${yoDiCorazon?'-filled':''}"></i> ${totalCorazones > 0 ? totalCorazones+' ' : ''}${yoDiCorazon?'Te encanta':'Me encanta'}
      </button>
      <button class="post-btn-comentar" onclick="toggleComentarBox('${p.id}')">
        <i class="ti ti-message-2"></i> ${(p.comentarios||[]).length > 0 ? (p.comentarios||[]).length+' ' : ''}Comentar
      </button>
    </div>
    ${comentariosHtml ? `<div class="post-comments">${comentariosHtml}</div>` : ''}
    <div class="post-comment-box" id="cbox-${p.id}" style="display:none">
      <div class="post-av" style="background:${getChatUserColor(currentUser?.user)};width:28px;height:28px;flex-shrink:0;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:.65rem;font-weight:700;color:#fff">${getChatUserIni(currentUser?.user)}</div>
      <input class="post-comment-input" id="cinput-${p.id}" placeholder="Escribe un comentario..." onkeydown="if(event.key==='Enter')comentarPost('${p.id}')">
      <button class="post-comment-send" onclick="comentarPost('${p.id}')"><i class="ti ti-send"></i></button>
    </div>
  </div>`;
}

function toggleComentarBox(postId) {
  const box = document.getElementById('cbox-'+postId);
  if (!box) return;
  const open = box.style.display !== 'flex';
  box.style.display = open ? 'flex' : 'none';
  if (open) document.getElementById('cinput-'+postId)?.focus();
}

function toggleCorazon(postId) {
  loadMomentosDB();
  const p = momentosDB.posts.find(x=>x.id===postId);
  if (!p) return;
  if (!p.corazones) p.corazones = {};
  if (p.corazones[currentUser.user]) {
    delete p.corazones[currentUser.user];
  } else {
    p.corazones[currentUser.user] = true;
  }
  saveMomentosDB();
  renderMomentos();
}

function comentarPost(postId) {
  const inp = document.getElementById('cinput-'+postId);
  const texto = inp?.value.trim();
  if (!texto) return;
  loadMomentosDB();
  const p = momentosDB.posts.find(x=>x.id===postId);
  if (!p) return;
  if (!p.comentarios) p.comentarios = [];
  p.comentarios.push({ autor: currentUser.user, texto, ts: Date.now() });
  saveMomentosDB();
  if (inp) inp.value = '';
  renderMomentos();
  // Auto-toggle comentar box cerrado
}

function deletePost(postId) {
  if (!confirm('¿Eliminar este recuerdo?')) return;
  loadMomentosDB();
  momentosDB.posts = momentosDB.posts.filter(p=>p.id!==postId);
  saveMomentosDB();
  renderMomentos();
  toast('Recuerdo eliminado');
}

let _momentoFile = null;

function previewMomentoFile(e) {
  const file = e.target.files[0]; if (!file) return;
  if (file.size > 20*1024*1024) { toast('Archivo máx. 20MB','error'); return; }
  const reader = new FileReader();
  reader.onload = ev => {
    _momentoFile = { data: ev.target.result, type: file.type.startsWith('video/') ? 'video' : 'image', name: file.name };
    const prev = document.getElementById('momento-file-preview');
    if (prev) {
      if (_momentoFile.type === 'image') {
        prev.innerHTML = `<img src="${_momentoFile.data}" style="max-height:140px;max-width:100%;border-radius:8px">`;
      } else {
        prev.innerHTML = `<video src="${_momentoFile.data}" style="max-height:140px;max-width:100%;border-radius:8px" controls></video>`;
      }
      prev.style.display = 'block';
    }
  };
  reader.readAsDataURL(file);
  e.target.value = '';
}

function publicarMomento() {
  const texto = document.getElementById('momento-texto')?.value.trim();
  if (!texto && !_momentoFile) { toast('Escribe algo o adjunta una imagen/video','error'); return; }
  loadMomentosDB();
  const post = {
    id: 'post_' + Date.now(),
    autor: currentUser.user,
    ts: Date.now(),
    texto: texto || '',
    corazones: {},
    comentarios: []
  };
  if (_momentoFile) {
    if (_momentoFile.type === 'video') post.video = _momentoFile.data;
    else post.imagen = _momentoFile.data;
  }
  momentosDB.posts.unshift(post);
  saveMomentosDB();
  // Reset
  const ta = document.getElementById('momento-texto'); if (ta) ta.value = '';
  const prev = document.getElementById('momento-file-preview'); if (prev) { prev.innerHTML=''; prev.style.display='none'; }
  _momentoFile = null;
  renderMomentos();
  toast('¡Recuerdo publicado! 🌟');
}

// ── ACTIVIDADES ESPECIALES ──
let actividadesDB = { items: [] };

function loadActividadesDB() {
  try {
    const s = localStorage.getItem('fsf_actividades_v1');
    actividadesDB = s ? JSON.parse(s) : { items: [] };
  } catch(e) { actividadesDB = { items: [] }; }
}
function saveActividadesDB() { localStorage.setItem('fsf_actividades_v1', JSON.stringify(actividadesDB)); }

function renderActividades() {
  loadActividadesDB();
  const el = document.getElementById('act-lista'); if (!el) return;
  const items = [...actividadesDB.items].sort((a,b)=>b.ts-a.ts);
  if (!items.length) {
    el.innerHTML = `<div class="empty-state"><div><i class="ti ti-calendar-event" style="font-size:2rem;color:var(--muted)"></i></div><p>Sin actividades registradas aún</p></div>`;
    return;
  }
  el.innerHTML = `<div class="tw"><table class="data-table">
    <thead><tr><th>#</th><th>Actividad</th><th>Tipo</th><th>Fecha</th><th>Descripción</th><th>Responsable</th><th>Estado</th><th>Acciones</th></tr></thead>
    <tbody>${items.map((a,i)=>{
      const resp = USUARIOS.find(u=>u.user===a.responsable);
      const respNom = resp?.nombre || a.responsable || '—';
      const estadoClass = a.estado==='completada'?'bg-green':a.estado==='cancelada'?'bg-red':'bg-orange';
      return `<tr>
        <td>${i+1}</td>
        <td><strong>${escHtml(a.nombre)}</strong></td>
        <td><span class="badge bg-navy">${escHtml(a.tipo)}</span></td>
        <td>${formatFecha(a.fecha)}</td>
        <td style="max-width:180px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(a.descripcion||'—')}</td>
        <td>${escHtml(respNom)}</td>
        <td><span class="badge ${estadoClass}">${a.estado||'pendiente'}</span></td>
        <td style="white-space:nowrap">
          <button class="btn-sm btn-edit" onclick="editActividad('${a.id}')">Editar</button>
          <button class="btn-sm btn-del" onclick="deleteActividad('${a.id}')">Eliminar</button>
        </td>
      </tr>`;
    }).join('')}</tbody>
  </table></div>`;
}

function saveActividad() {
  const nombre = document.getElementById('act-nombre')?.value.trim();
  const tipo = document.getElementById('act-tipo')?.value;
  const fecha = document.getElementById('act-fecha')?.value;
  const descripcion = document.getElementById('act-desc')?.value.trim();
  const responsable = document.getElementById('act-resp')?.value;
  const estado = document.getElementById('act-estado')?.value;
  if (!nombre || !fecha) { toast('Nombre y fecha son obligatorios','error'); return; }
  loadActividadesDB();
  const editId = document.getElementById('act-edit-id')?.value;
  if (editId) {
    const idx = actividadesDB.items.findIndex(x=>x.id===editId);
    if (idx>=0) {
      actividadesDB.items[idx] = { ...actividadesDB.items[idx], nombre, tipo, fecha, descripcion, responsable, estado };
    }
  } else {
    actividadesDB.items.push({ id:'act_'+Date.now(), nombre, tipo, fecha, descripcion, responsable, estado, ts: Date.now() });
  }
  saveActividadesDB();
  closeM('m-actividad');
  renderActividades();
  toast('Actividad guardada ✓');
}

function editActividad(id) {
  loadActividadesDB();
  const a = actividadesDB.items.find(x=>x.id===id); if (!a) return;
  document.getElementById('act-edit-id').value = a.id;
  document.getElementById('act-nombre').value = a.nombre||'';
  document.getElementById('act-tipo').value = a.tipo||'general';
  document.getElementById('act-fecha').value = a.fecha||'';
  document.getElementById('act-desc').value = a.descripcion||'';
  document.getElementById('act-resp').value = a.responsable||'';
  document.getElementById('act-estado').value = a.estado||'pendiente';
  document.getElementById('m-act-title').textContent = 'Editar Actividad';
  openM('m-actividad');
}

function openNewActividad() {
  document.getElementById('act-edit-id').value = '';
  document.getElementById('act-nombre').value = '';
  document.getElementById('act-tipo').value = 'general';
  document.getElementById('act-fecha').value = new Date().toISOString().split('T')[0];
  document.getElementById('act-desc').value = '';
  document.getElementById('act-resp').value = '';
  document.getElementById('act-estado').value = 'pendiente';
  document.getElementById('m-act-title').textContent = 'Nueva Actividad';
  openM('m-actividad');
}

function deleteActividad(id) {
  if (!confirm('¿Eliminar esta actividad?')) return;
  loadActividadesDB();
  actividadesDB.items = actividadesDB.items.filter(x=>x.id!==id);
  saveActividadesDB();
  renderActividades();
  toast('Actividad eliminada');
}

function poblarActRespSelect() {
  const el = document.getElementById('act-resp'); if (!el) return;
  el.innerHTML = '<option value="">Sin asignar</option>' +
    USUARIOS.filter(u=>u.estado!=='inactivo').map(u=>`<option value="${u.user}">${u.nombre||u.user}</option>`).join('');
}

// ── EDITAR APORTES ──
function openEditAporte(id) {
  const a = DB.aportes.find(x=>x.id===id); if (!a) return;
  document.getElementById('eap-id').value = a.id;
  document.getElementById('eap-mid').value = a.miembroId;
  document.getElementById('eap-mes').value = a.mes;
  document.getElementById('eap-year').value = a.año;
  document.getElementById('eap-valor').value = a.valor;
  document.getElementById('eap-obs').value = a.obs||'';
  openM('m-edit-aporte');
}
function saveEditAporte() {
  const id = parseInt(document.getElementById('eap-id').value);
  const miembroId = parseInt(document.getElementById('eap-mid').value);
  const mes = document.getElementById('eap-mes').value;
  const año = parseInt(document.getElementById('eap-year').value);
  const valor = parseFloat(document.getElementById('eap-valor').value);
  const obs = document.getElementById('eap-obs').value.trim();
  if (!miembroId||!mes||!año||isNaN(valor)||valor<=0){toast('Complete todos los campos','error');return;}
  const idx = DB.aportes.findIndex(x=>x.id===id);
  if (idx>=0) { DB.aportes[idx]={...DB.aportes[idx],miembroId,mes,año,valor,obs}; }
  saveDB();closeM('m-edit-aporte');renderAportes();renderDashboard();renderAhorros();
  toast('Aporte actualizado ✓');
}

// ── EDITAR ONCES ──
function openEditOnce(id) {
  const o = DB.onces.find(x=>x.id===id); if (!o) return;
  document.getElementById('eoc-id').value = o.id;
  document.getElementById('eoc-mid').value = o.miembroId;
  document.getElementById('eoc-mes').value = o.mes;
  document.getElementById('eoc-year').value = o.año;
  document.getElementById('eoc-valor').value = o.valor;
  document.getElementById('eoc-obs').value = o.obs||'';
  openM('m-edit-once');
}
function saveEditOnce() {
  const id = parseInt(document.getElementById('eoc-id').value);
  const miembroId = parseInt(document.getElementById('eoc-mid').value);
  const mes = document.getElementById('eoc-mes').value;
  const año = parseInt(document.getElementById('eoc-year').value);
  const valor = parseFloat(document.getElementById('eoc-valor').value);
  const obs = document.getElementById('eoc-obs').value.trim();
  if (!miembroId||!mes||!año||isNaN(valor)||valor<=0){toast('Complete todos los campos','error');return;}
  const idx = DB.onces.findIndex(x=>x.id===id);
  if (idx>=0) { DB.onces[idx]={...DB.onces[idx],miembroId,mes,año,valor,obs}; }
  saveDB();closeM('m-edit-once');renderOnces();renderDashboard();renderAhorros();
  toast('Pago de onces actualizado ✓');
}

// ── EDITAR PRÉSTAMOS ──
function openEditPrestamo(id) {
  const p = DB.prestamos.find(x=>x.id===id); if (!p) return;
  document.getElementById('epr-id').value = p.id;
  document.getElementById('epr-mid').value = p.miembroId;
  document.getElementById('epr-fecha').value = p.fecha;
  document.getElementById('epr-monto').value = p.monto;
  document.getElementById('epr-tasa').value = p.tasa;
  document.getElementById('epr-cuotas').value = p.cuotas;
  document.getElementById('epr-estado').value = p.estado;
  document.getElementById('epr-obs').value = p.obs||'';
  openM('m-edit-prest');
}
function saveEditPrestamo() {
  const id = parseInt(document.getElementById('epr-id').value);
  const miembroId = parseInt(document.getElementById('epr-mid').value);
  const fecha = document.getElementById('epr-fecha').value;
  const monto = parseFloat(document.getElementById('epr-monto').value);
  const tasa = parseFloat(document.getElementById('epr-tasa').value);
  const cuotas = parseInt(document.getElementById('epr-cuotas').value);
  const estado = document.getElementById('epr-estado').value;
  const obs = document.getElementById('epr-obs').value.trim();
  if(!miembroId||!fecha||isNaN(monto)||monto<=0||isNaN(tasa)||isNaN(cuotas)){toast('Complete todos los campos','error');return;}
  const idx = DB.prestamos.findIndex(x=>x.id===id);
  if (idx>=0) { DB.prestamos[idx]={...DB.prestamos[idx],miembroId,fecha,monto,tasa,cuotas,estado,obs}; }
  saveDB();closeM('m-edit-prest');renderPrestamos();renderDashboard();actualizarSelectsPago();
  toast('Préstamo actualizado ✓');
}

// ── EDITAR PAGOS DE CUOTAS ──
function openEditPago(id) {
  const p = DB.pagos.find(x=>x.id===id); if (!p) return;
  document.getElementById('epg-id').value = p.id;
  document.getElementById('epg-prest').value = p.prestamoId;
  document.getElementById('epg-fecha').value = p.fecha;
  document.getElementById('epg-cap').value = p.capital;
  document.getElementById('epg-int').value = p.interes;
  document.getElementById('epg-tot').value = p.total;
  document.getElementById('epg-obs').value = p.obs||'';
  openM('m-edit-pago');
}
function saveEditPago() {
  const id = parseInt(document.getElementById('epg-id').value);
  const prestamoId = parseInt(document.getElementById('epg-prest').value);
  const fecha = document.getElementById('epg-fecha').value;
  const capital = parseFloat(document.getElementById('epg-cap').value)||0;
  const interes = parseFloat(document.getElementById('epg-int').value)||0;
  const total = capital + interes;
  const obs = document.getElementById('epg-obs').value.trim();
  if(!prestamoId||!fecha||total<=0){toast('Complete los campos correctamente','error');return;}
  const idx = DB.pagos.findIndex(x=>x.id===id);
  if (idx>=0) { DB.pagos[idx]={...DB.pagos[idx],prestamoId,fecha,capital,interes,total,obs}; }
  saveDB();closeM('m-edit-pago');renderPagos();renderPrestamos();renderDashboard();
  toast('Pago actualizado ✓');
}
function updEditPagoTot() {
  const c = parseFloat(document.getElementById('epg-cap')?.value)||0;
  const i = parseFloat(document.getElementById('epg-int')?.value)||0;
  const t = document.getElementById('epg-tot'); if(t) t.value = c+i;
}

// ── ACTUALIZAR RENDER DE TABLAS CON BOTÓN EDITAR ──
// Sobrescribir renderAportes para agregar botón Editar
(function patchRenderAportes() {
  const _orig = window.renderAportes;
  window.renderAportes = function() {
    const año=document.getElementById('fil-ap-year')?.value;
    const mes=document.getElementById('fil-ap-mes')?.value;
    let data=[...DB.aportes];
    if(año) data=data.filter(a=>String(a.año)===String(año));
    if(mes) data=data.filter(a=>a.mes===mes);
    data.sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));
    const total=data.reduce((s,a)=>s+(a.valor||0),0);
    const el=document.getElementById('tbl-aportes'); if(!el) return;
    
    // Label de fecha
    const lbl = document.getElementById('lbl-fecha-aportes');
    if(lbl) lbl.textContent = getLabelFechaRegistros();
    
    if(!data.length){el.innerHTML='<div class="empty-state"><div><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 8v8M8 12h8"/></svg></div><p>No hay aportes con estos filtros</p></div>';return;}
    el.innerHTML=`<div class="tw"><table class="data-table">
      <thead><tr><th>#</th><th>Miembro</th><th>Cargo</th><th>Mes</th><th>Año</th><th>Valor</th><th>Fecha</th><th>Obs.</th><th>Acciones</th></tr></thead>
      <tbody>${data.map((a,i)=>{
        const m=getMiembro(a.miembroId);
        return `<tr>
          <td>${i+1}</td>
          <td><div style="display:flex;align-items:center;gap:.5rem"><div class="av-sm" style="background:${m?.color}">${m?.iniciales}</div><span>${m?.nombre||'—'}</span>${m?getRolVerifyBadge(m.rol):''}</div></td>
          <td><span class="badge bg-navy">${m?.rol||''}</span></td>
          <td>${a.mes}</td><td>${a.año}</td>
          <td><strong>${fmt(a.valor)}</strong></td>
          <td>${formatFecha(a.fecha)}</td>
          <td>${a.obs||'—'}</td>
          <td style="white-space:nowrap">
            ${a.foto?`<button class="btn-sm btn-foto" onclick="verFoto(DB.aportes.find(x=>x.id===${a.id})?.foto,'Evidencia Aporte')">Ver</button> `:''}
            <button class="btn-sm btn-edit" onclick="openEditAporte(${a.id})">Editar</button>
            <button class="btn-sm btn-del" onclick="deleteAporte(${a.id})">Eliminar</button>
          </td>
        </tr>`;
      }).join('')}</tbody>
      <tfoot><tr><td colspan="5">TOTAL</td><td><strong>${fmt(total)}</strong></td><td colspan="3">${data.length} registros</td></tr></tfoot>
    </table></div>`;
  };
})();

// Sobrescribir renderOnces para agregar botón Editar
(function patchRenderOnces() {
  window.renderOnces = function() {
    const añoFil = document.getElementById('fil-oc-year')?.value;
    const mesFil = document.getElementById('fil-oc-mes')?.value;
    const el = document.getElementById('tbl-onces'); if (!el) return;
    const lbl = document.getElementById('lbl-fecha-onces');
    if(lbl) lbl.textContent = getLabelFechaRegistros();

    const añoBase = parseInt(añoFil) || getAño();
    const mesActualIdx = new Date().getMonth();
    const añoActual = getAño();

    const mesesTimeline = MESES.map((mes, idx) => {
      const anf = getAnfitrion(mes, añoBase);
      const pagosEste = DB.onces.filter(o => o.mes === mes && o.año === añoBase);
      const totalPagado = pagosEste.reduce((s, o) => s + (o.valor || 0), 0);
      const pagantes = pagosEste.map(o => o.miembroId);
      // Los que DEBEN pagar = todos menos anfitrión
      const debenPagar = MIEMBROS.filter(m => m.id !== anf.id);
      const todosPagaron = debenPagar.every(m => pagantes.includes(m.id));
      const algunoPago = pagantes.length > 0;
      const esMesActual = (idx === mesActualIdx && añoBase === añoActual);
      const esPasado = añoBase < añoActual || (añoBase === añoActual && idx < mesActualIdx);
      return { mes, idx, anf, pagosEste, totalPagado, pagantes, debenPagar, todosPagaron, algunoPago, esMesActual, esPasado };
    });

    const timelineFiltrado = mesFil ? mesesTimeline.filter(t => t.mes === mesFil) : mesesTimeline;
    const mesHero = mesesTimeline.find(t => t.esMesActual) || mesesTimeline.find(t => !t.esPasado) || mesesTimeline[mesActualIdx];

    let html = '';

    if (!mesFil) {
      html += `
      <div class="onces-hero">
        <div class="onces-hero-left">
          <div class="onces-hero-badge">${mesHero.esMesActual ? '🟢 Mes en curso' : '📅 Próximo'}</div>
          <div class="onces-hero-av" style="background:${mesHero.anf.color}">${mesHero.anf.iniciales}</div>
          <div>
            <div class="onces-hero-label">🏠 Anfitriona de Onces — ${mesHero.mes} ${añoBase}</div>
            <div class="onces-hero-name">${mesHero.anf.nombre}</div>
            <div class="onces-hero-rol">${mesHero.anf.rol} · <strong>No aporta este mes</strong></div>
          </div>
        </div>
        <div class="onces-hero-right">
          <div class="onces-hero-stat">
            <span class="onces-hero-stat-val">${mesHero.pagantes.length}/${mesHero.debenPagar.length}</span>
            <span class="onces-hero-stat-lbl">Pagaron (de las que deben)</span>
          </div>
          <div class="onces-hero-stat">
            <span class="onces-hero-stat-val">${fmt(mesHero.totalPagado)}</span>
            <span class="onces-hero-stat-lbl">Recaudado · Esperado: ${fmt(mesHero.debenPagar.length * ONCES_VALOR_POR_MIEMBRO)}</span>
          </div>
          <div class="onces-hero-members">
            ${MIEMBROS.map(m => {
              const esAnf = m.id === mesHero.anf.id;
              const pago = mesHero.pagosEste.find(o => o.miembroId === m.id);
              return `<div class="onces-hero-member ${esAnf ? 'anfitrion' : pago ? 'pagado' : 'pendiente'}" title="${m.nombre}: ${esAnf ? 'Anfitriona · no paga este mes' : pago ? fmt(ONCES_VALOR_POR_MIEMBRO) : 'Pendiente · '+fmt(ONCES_VALOR_POR_MIEMBRO)}">
                <div class="onces-hero-member-av" style="background:${m.color}">${m.iniciales}</div>
                <div class="onces-hero-member-name">${m.nombre.split(' ')[0]}</div>
                <div class="onces-hero-member-status">${esAnf
                  ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#D97706" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-6 9 6v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>`
                  : pago
                  ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`
                  : `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`}</div>
              </div>`;
            }).join('')}
          </div>
          <div style="font-size:.72rem;color:var(--muted);margin-top:.3rem">🏠 Anfitriona: no aporta · Los demás: ${fmt(ONCES_VALOR_POR_MIEMBRO)} c/u</div>
        </div>
      </div>`;

      html += `<div class="onces-timeline-title">Rotación anual ${añoBase}</div>
      <div class="onces-timeline">`;

      mesesTimeline.forEach(t => {
        let estado = '';
        let estadoClass = '';
        if (t.todosPagaron) { estado = 'Completado'; estadoClass = 'completado'; }
        else if (t.algunoPago) { estado = 'Parcial'; estadoClass = 'parcial'; }
        else if (t.esMesActual) { estado = 'En curso'; estadoClass = 'en-curso'; }
        else if (t.esPasado) { estado = 'Sin pago'; estadoClass = 'sin-pago'; }
        else { estado = 'Pendiente'; estadoClass = 'pendiente'; }

        html += `
        <div class="onces-month-card ${estadoClass} ${t.esMesActual ? 'actual' : ''}">
          <div class="omc-header">
            <span class="omc-mes">${t.mes.slice(0,3)}</span>
            <span class="omc-status-dot ${estadoClass}"></span>
          </div>
          <div class="omc-av" style="background:${t.anf.color}">${t.anf.iniciales}</div>
          <div class="omc-name">${t.anf.nombre.split(' ')[0]}</div>
          <div class="omc-role-tag" style="font-size:.58rem;color:var(--muted)">🏠 Anfitriona</div>
          <div class="omc-miembros">
            ${MIEMBROS.map(m => {
              const esAnf = m.id === t.anf.id;
              const ok = t.pagantes.includes(m.id);
              return `<div class="omc-pip ${esAnf ? '' : ok ? 'ok' : ''}" title="${m.nombre}: ${esAnf ? 'Anfitriona' : ok ? 'Pagó' : 'Pendiente'}"
                style="background:${esAnf ? '#F59E0B' : ok ? m.color : 'var(--border2)'}"></div>`;
            }).join('')}
          </div>
          <div class="omc-badge ${estadoClass}">${estado}</div>
        </div>`;
      });

      html += `</div>`;
    }

    // Tabla de pagos
    let data = [...DB.onces];
    if (añoFil) data = data.filter(o => String(o.año) === String(añoFil));
    if (mesFil) data = data.filter(o => o.mes === mesFil);
    data.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
    const total = data.reduce((s, o) => s + (o.valor || 0), 0);

    if (!data.length) {
      html += '<div class="empty-state"><div>☕</div><p>No hay pagos de onces con estos filtros</p></div>';
    } else {
      html += `<div class="tw" style="margin-top:1.2rem"><table class="data-table">
        <thead><tr><th>#</th><th>Miembro</th><th>Mes / Año</th><th>Valor</th><th>Fecha</th><th>Obs.</th><th>Anfitrión del mes</th><th>Acciones</th></tr></thead>
        <tbody>${data.map((o, i) => {
          const m = getMiembro(o.miembroId);
          const anf = getAnfitrion(o.mes, o.año);
          const esAnf = m && anf && m.id === anf.id;
          return `<tr>
            <td>${i + 1}</td>
            <td><div style="display:flex;align-items:center;gap:.5rem"><div class="av-sm" style="background:${m?.color}">${m?.iniciales}</div><span>${m?.nombre}</span>${m?getRolVerifyBadge(m.rol):''}</div></td>
            <td>${o.mes} ${o.año}</td>
            <td><strong>${fmt(o.valor)}</strong></td>
            <td>${formatFecha(o.fecha)}</td>
            <td>${o.obs || '—'}</td>
            <td><div style="display:flex;align-items:center;gap:.3rem"><div class="av-sm" style="background:${anf?.color};width:18px;height:18px;font-size:.55rem">${anf?.iniciales}</div><span style="font-size:.78rem">${esAnf?'<strong style="color:#D97706">🏠 '+anf?.nombre.split(' ')[0]+'</strong>':anf?.nombre.split(' ')[0]}</span></div></td>
            <td style="white-space:nowrap">
              ${o.foto ? `<button class="btn-sm btn-foto" onclick="verFoto(DB.onces.find(x=>x.id===${o.id})?.foto,'Comprobante Onces')">Ver</button> ` : ''}
              <button class="btn-sm btn-edit" onclick="openEditOnce(${o.id})">Editar</button>
              <button class="btn-sm btn-del" onclick="deleteOnce(${o.id})">Eliminar</button>
            </td>
          </tr>`;
        }).join('')}</tbody>
        <tfoot><tr><td colspan="3">TOTAL</td><td><strong>${fmt(total)}</strong></td><td colspan="4">${data.length} registros</td></tr></tfoot>
      </table></div>`;
    }

    el.innerHTML = html;
  };
})();

// Sobrescribir renderPrestamos para agregar botón Editar
(function patchRenderPrestamos() {
  window.renderPrestamos = function() {
    const estado=document.getElementById('fil-pr-estado')?.value;
    const miembroId=document.getElementById('fil-pr-miembro')?.value;
    let data=[...DB.prestamos];
    if(estado) data=data.filter(p=>p.estado===estado);
    if(miembroId) data=data.filter(p=>String(p.miembroId)===String(miembroId));
    data.sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));
    const el=document.getElementById('tbl-prestamos'); if(!el) return;
    const lbl = document.getElementById('lbl-fecha-prestamos');
    if(lbl) lbl.textContent = getLabelFechaRegistros();
    if(!data.length){el.innerHTML='<div class="empty-state"><div>🏦</div><p>No hay préstamos</p></div>';return;}
    el.innerHTML=`<div class="tw"><table class="data-table">
      <thead><tr><th>#</th><th>Miembro</th><th>Fecha</th><th>Monto</th><th>Tasa</th><th>Cuotas</th><th>Capital Pagado</th><th>Saldo</th><th>Próx. Interés (sobre saldo)</th><th>Estado</th><th>Obs.</th><th>Acciones</th></tr></thead>
      <tbody>${data.map((p,i)=>{
        const m=getMiembro(p.miembroId);
        const cap=DB.pagos.filter(x=>x.prestamoId===p.id).reduce((s,x)=>s+(x.capital||0),0);
        const saldo=p.monto-cap;
        const pagosN=DB.pagos.filter(x=>x.prestamoId===p.id).length;
        // Interés correcto: sobre saldo real
        const interes = p.estado==='activo' ? fmt(Math.round(saldo*(p.tasa/100))) : '—';
        return `<tr>
          <td>${i+1}</td><td>${m?.nombre||'—'}</td>
          <td>${formatFecha(p.fecha)}</td><td><strong>${fmt(p.monto)}</strong></td>
          <td>${p.tasa}%</td><td>${pagosN}/${p.cuotas}</td>
          <td>${fmt(cap)}</td><td><strong style="color:${saldo>0?'var(--red)':'var(--green)'}">${fmt(saldo)}</strong></td>
          <td><span style="color:var(--amber);font-weight:600">${interes}</span></td>
          <td><span class="badge ${p.estado==='activo'?'bg-orange':'bg-green'}">${p.estado==='activo'?'Activo':'Pagado'}</span></td>
          <td style="max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${p.obs||'—'}</td>
          <td style="white-space:nowrap">
            ${p.foto?`<button class="btn-sm btn-foto" onclick="verFoto(DB.prestamos.find(x=>x.id===${p.id})?.foto,'Documento Préstamo')">Ver</button><br>`:''}
            <button class="btn-sm btn-edit" onclick="openEditPrestamo(${p.id})">Editar</button>
            <button class="btn-sm btn-edit" onclick="togglePrestamo(${p.id})" style="margin-top:2px">${p.estado==='activo'?'Cerrar':'Activar'}</button>
            <button class="btn-sm btn-del" onclick="deletePrestamo(${p.id})" style="margin-top:2px">Eliminar</button>
          </td>
        </tr>`;
      }).join('')}</tbody>
    </table></div>`;
  };
})();

// Sobrescribir renderPagos para agregar botón Editar y corrección de interés
(function patchRenderPagos() {
  window.renderPagos = function() {
    const pid=document.getElementById('fil-pg-prest')?.value;
    let data=[...DB.pagos];
    if(pid) data=data.filter(p=>String(p.prestamoId)===String(pid));
    data.sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));
    const el=document.getElementById('tbl-pagos'); if(!el) return;
    const lbl = document.getElementById('lbl-fecha-pagos');
    if(lbl) lbl.textContent = getLabelFechaRegistros();
    if(!data.length){el.innerHTML='<div class="empty-state"><div>📄</div><p>No hay pagos de cuotas</p></div>';return;}
    const tCap=data.reduce((s,p)=>s+(p.capital||0),0);
    const tInt=data.reduce((s,p)=>s+(p.interes||0),0);
    const tTot=data.reduce((s,p)=>s+(p.total||0),0);
    el.innerHTML=`<div class="tw"><table class="data-table">
      <thead><tr><th>#</th><th>Miembro</th><th>Fecha</th><th>Capital</th><th>Intereses</th><th>Total</th><th>Obs.</th><th>Acciones</th></tr></thead>
      <tbody>${data.map((p,i)=>{
        const pr=DB.prestamos.find(x=>x.id===p.prestamoId);
        const mem=getMiembro(pr?.miembroId);
        return `<tr>
          <td>${i+1}</td><td>${mem?.nombre||'—'}</td>
          <td>${formatFecha(p.fecha)}</td><td>${fmt(p.capital)}</td>
          <td><span class="badge bg-orange">${fmt(p.interes)}</span></td>
          <td><strong>${fmt(p.total)}</strong></td>
          <td>${p.obs||'—'}</td>
          <td style="white-space:nowrap">
            ${p.foto?`<button class="btn-sm btn-foto" onclick="verFoto(DB.pagos.find(x=>x.id===${p.id})?.foto,'Comprobante Pago')">Ver</button> `:''}
            <button class="btn-sm btn-edit" onclick="openEditPago(${p.id})">Editar</button>
            <button class="btn-sm btn-del" onclick="deletePago(${p.id})">Eliminar</button>
          </td>
        </tr>`;
      }).join('')}</tbody>
      <tfoot><tr><td colspan="3">TOTALES</td><td><strong>${fmt(tCap)}</strong></td><td><strong>${fmt(tInt)}</strong></td><td><strong>${fmt(tTot)}</strong></td><td colspan="2">${data.length} pagos</td></tr></tfoot>
    </table></div>`;
  };
})();

// ── CORRECCIÓN updPagoInfo: usa interés sobre saldo real ──
(function patchUpdPagoInfo() {
  window.updPagoInfo = function() {
    const id=parseInt(document.getElementById('pg-prest').value);
    const p=DB.prestamos.find(x=>x.id===id);
    const info=document.getElementById('pg-info');
    if(!p){if(info)info.style.display='none';return;}
    const pagosH=DB.pagos.filter(x=>x.prestamoId===id);
    const capPag=pagosH.reduce((s,x)=>s+(x.capital||0),0);
    const saldo=p.monto-capPag;
    const rest=p.cuotas-pagosH.length;
    // CORRECCIÓN: interés siempre sobre saldo pendiente real
    const intEst=Math.round(saldo*(p.tasa/100));
    const capSug=rest>0?Math.round(saldo/rest):saldo;
    const totalCuota = capSug + intEst;
    if(info){
      info.style.display='block';
      info.innerHTML=`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:.4rem;font-size:.81rem">
        <div><span style="color:var(--muted)">Titular:</span> <strong>${getMiembro(p.miembroId)?.nombre||'—'}</strong></div>
        <div><span style="color:var(--muted)">Saldo:</span> <strong style="color:var(--red)">${fmt(saldo)}</strong></div>
        <div><span style="color:var(--muted)">Interés (${p.tasa}% sobre saldo):</span> <strong style="color:var(--amber)">${fmt(intEst)}</strong></div>
        <div><span style="color:var(--muted)">Capital sugerido:</span> <strong>${fmt(capSug)}</strong></div>
        <div><span style="color:var(--muted)">Total cuota sugerida:</span> <strong style="color:var(--green)">${fmt(totalCuota)}</strong></div>
        <div><span style="color:var(--muted)">Cuotas:</span> <strong>${pagosH.length}/${p.cuotas}</strong> (${rest} rest.)</div>
      </div>`;
    }
    const pgCap=document.getElementById('pg-cap'); if(pgCap) pgCap.value=capSug;
    const pgInt=document.getElementById('pg-int'); if(pgInt) pgInt.value=intEst;
    updTot();
  };
})();

// ── NAV: agregar secciones momentos y actividades ──
(function patchGo() {
  const _origGo = window.go;
  window.go = function(sec, el) {
    _origGo(sec, el);
    if (sec === 'momentos') { initMomentos(); }
    if (sec === 'actividades') { renderActividades(); poblarActRespSelect(); }
    if (sec === 'gastos') { renderGastos(); poblarGastosAprobadorSelect(); }
  };
  // También actualizar el mapa de títulos
  const titlesExtra = { momentos:'Momentos & Recuerdos', actividades:'Otras Actividades' };
  const _origGo2 = window.go;
})();

// ── UPDATE CHAT NAV BADGE ──
function updateChatNavBadge() {
  const totalUnread = chatDB.convs
    .filter(c=>c.participants.includes(currentUser?.user))
    .reduce((s,c)=>s+(c.unread?.(currentUser?.user)||0),0);
  const nb = document.getElementById('chat-nav-unread');
  if (nb) { nb.textContent = totalUnread||''; nb.style.display = totalUnread>0?'inline-flex':'none'; }
}


// ═══════════════════════════════════════════
// PARCHE v5 — GASTOS, NOTIF, AUDIO, DASHBOARD
// ═══════════════════════════════════════════

// ── GASTOS DEL FONDO ──
let gastosDB = { items: [] };

function loadGastosDB() {
  try {
    const s = localStorage.getItem('fsf_gastos_v1');
    gastosDB = s ? JSON.parse(s) : { items: [] };
  } catch(e) { gastosDB = { items: [] }; }
}
function saveGastosDB() { localStorage.setItem('fsf_gastos_v1', JSON.stringify(gastosDB)); }

const GASTO_CATS = {
  admin:      { label: 'Administrativo', emoji: '🗂', color: '#2563EB' },
  cumpleanos: { label: 'Cumpleaños',     emoji: '🎂', color: '#DC2626' },
  dominio:    { label: 'Dominio/Sistema', emoji: '🌐', color: '#7C3AED' },
  reunion:    { label: 'Reunión',         emoji: '🤝', color: '#059669' },
  otro:       { label: 'Otro',            emoji: '📋', color: '#9CA3AF' }
};

function poblarGastosAprobadorSelect() {
  const el = document.getElementById('gs-aprobador'); if (!el) return;
  el.innerHTML = '<option value="">Sin especificar</option>' +
    USUARIOS.filter(u=>u.estado!=='inactivo').map(u=>`<option value="${u.user}">${u.nombre||u.user}</option>`).join('');
}

function renderGastos() {
  loadGastosDB();

  // Poblar filtro años
  const añosSet = new Set(gastosDB.items.map(g=>new Date(g.fecha).getFullYear()).filter(Boolean));
  añosSet.add(new Date().getFullYear());
  const añosFil = document.getElementById('fil-gs-year');
  if (añosFil && !añosFil.options.length) {
    añosFil.innerHTML = '<option value="">Todos</option>' +
      [...añosSet].sort((a,b)=>b-a).map(y=>`<option value="${y}">${y}</option>`).join('');
  }

  const añoFil = document.getElementById('fil-gs-year')?.value;
  const catFil = document.getElementById('fil-gs-cat')?.value;

  let items = [...gastosDB.items];
  if (añoFil) items = items.filter(g=>(g.fecha||'').startsWith(añoFil));
  if (catFil) items = items.filter(g=>g.cat===catFil);
  items.sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));

  // Corte lbl
  const corteEl = document.getElementById('gastos-corte-lbl');
  if (corteEl) {
    const hoy = new Date();
    const opts = {weekday:'long',day:'numeric',month:'long',year:'numeric'};
    corteEl.innerHTML = `<span style="display:inline-flex;align-items:center;gap:.35rem;background:linear-gradient(90deg,#EFF6FF,#F0FDF4);border:1px solid var(--border2);border-radius:20px;padding:.28rem .9rem;font-size:.78rem;font-weight:600;color:var(--navy)"><i class="ti ti-calendar-check" style="color:var(--green)"></i>Corte al ${hoy.toLocaleDateString('es-CO',opts)}</span>`;
  }

  // Stats
  const totalGastado = gastosDB.items.reduce((s,g)=>s+(g.valor||0),0);
  const totalFiltrado = items.reduce((s,g)=>s+(g.valor||0),0);
  const porCat = {};
  gastosDB.items.forEach(g=>{ porCat[g.cat] = (porCat[g.cat]||0)+(g.valor||0); });
  const topCat = Object.entries(porCat).sort((a,b)=>b[1]-a[1])[0];

  const sg = document.getElementById('gastos-stats-grid');
  if (sg) sg.innerHTML = `
    <div class="stat-card">
      <div class="sc-ic" style="background:#FEF2F2;color:#DC2626"><i class="ti ti-arrow-bar-down" style="font-size:1.2rem"></i></div>
      <div class="sc-lbl">Total Gastado</div>
      <div class="sc-val" style="color:#DC2626">${fmt(totalGastado)}</div>
      <div class="sc-sub">Histórico del fondo</div>
    </div>
    <div class="stat-card">
      <div class="sc-ic" style="background:#EFF6FF;color:#2563EB"><i class="ti ti-filter" style="font-size:1.2rem"></i></div>
      <div class="sc-lbl">Gastos Filtrados</div>
      <div class="sc-val" style="color:#2563EB">${fmt(totalFiltrado)}</div>
      <div class="sc-sub">${items.length} registro(s)</div>
    </div>
    <div class="stat-card">
      <div class="sc-ic" style="background:#F5F3FF;color:#7C3AED"><i class="ti ti-tag" style="font-size:1.2rem"></i></div>
      <div class="sc-lbl">Mayor Categoría</div>
      <div class="sc-val" style="color:#7C3AED;font-size:1rem">${topCat ? (GASTO_CATS[topCat[0]]?.emoji+' '+GASTO_CATS[topCat[0]]?.label) : '—'}</div>
      <div class="sc-sub">${topCat ? fmt(topCat[1]) : 'Sin datos'}</div>
    </div>
    <div class="stat-card">
      <div class="sc-ic" style="background:#ECFDF5;color:#059669"><i class="ti ti-receipt" style="font-size:1.2rem"></i></div>
      <div class="sc-lbl">Registros Totales</div>
      <div class="sc-val" style="color:#059669">${gastosDB.items.length}</div>
      <div class="sc-sub">Todos los egresos</div>
    </div>`;

  const el = document.getElementById('tbl-gastos'); if (!el) return;
  if (!items.length) {
    el.innerHTML = `<div class="empty-state"><div><i class="ti ti-arrow-bar-down" style="font-size:2rem;color:var(--muted)"></i></div><p>No hay gastos registrados con estos filtros</p></div>`;
    return;
  }
  el.innerHTML = `<div class="tw"><table class="data-table">
    <thead><tr><th>#</th><th>Descripción</th><th>Categoría</th><th>Valor</th><th>Fecha</th><th>Aprobado por</th><th>Obs.</th><th>Acciones</th></tr></thead>
    <tbody>${items.map((g,i)=>{
      const cat = GASTO_CATS[g.cat] || GASTO_CATS.otro;
      const aprob = USUARIOS.find(u=>u.user===g.aprobador);
      return `<tr>
        <td>${i+1}</td>
        <td><strong>${escHtml(g.desc||'—')}</strong></td>
        <td><span class="badge" style="background:${cat.color}22;color:${cat.color};border:1px solid ${cat.color}44">${cat.emoji} ${cat.label}</span></td>
        <td><strong style="color:var(--red)">${fmt(g.valor)}</strong></td>
        <td>${formatFecha(g.fecha)}</td>
        <td>${aprob?.nombre || g.aprobador || '—'}</td>
        <td>${escHtml(g.obs||'—')}</td>
        <td style="white-space:nowrap">
          ${g.foto?`<button class="btn-sm btn-foto" onclick="verFotoGasto('${g.id}')">Ver</button> `:''}
          <button class="btn-sm btn-edit" onclick="openEditGasto('${g.id}')">Editar</button>
          <button class="btn-sm btn-del" onclick="deleteGasto('${g.id}')">Eliminar</button>
        </td>
      </tr>`;
    }).join('')}</tbody>
    <tfoot><tr><td colspan="3">TOTAL</td><td><strong style="color:var(--red)">${fmt(totalFiltrado)}</strong></td><td colspan="4">${items.length} registros</td></tr></tfoot>
  </table></div>`;
}

function saveGasto() {
  const editId = document.getElementById('gs-edit-id')?.value;
  const desc = document.getElementById('gs-desc')?.value.trim();
  const cat = document.getElementById('gs-cat')?.value;
  const valor = parseFloat(document.getElementById('gs-valor')?.value)||0;
  const fecha = document.getElementById('gs-fecha')?.value;
  const aprobador = document.getElementById('gs-aprobador')?.value;
  const obs = document.getElementById('gs-obs')?.value.trim();
  const foto = uploadedFiles['gs-preview']||null;
  if (!desc || !fecha || valor <= 0) { toast('Descripción, fecha y valor son obligatorios','error'); return; }
  loadGastosDB();
  if (editId) {
    const idx = gastosDB.items.findIndex(g=>g.id===editId);
    if (idx>=0) gastosDB.items[idx] = { ...gastosDB.items[idx], desc, cat, valor, fecha, aprobador, obs, ...(foto?{foto}:{}) };
    toast('Gasto actualizado ✓');
  } else {
    gastosDB.items.push({ id:'gs_'+Date.now(), desc, cat, valor, fecha, aprobador, obs, foto, ts: Date.now() });
    toast('Gasto registrado ✓');
  }
  delete uploadedFiles['gs-preview'];
  resetUpload('gs-upload-ico','gs-upload-txt','gs-preview','','Sube foto del recibo o comprobante');
  saveGastosDB();
  closeM('m-gasto');
  renderGastos();
  renderDashboard();
  document.getElementById('gs-edit-id').value = '';
}

function openEditGasto(id) {
  loadGastosDB();
  const g = gastosDB.items.find(x=>x.id===id); if (!g) return;
  document.getElementById('gs-edit-id').value = g.id;
  document.getElementById('gs-desc').value = g.desc||'';
  document.getElementById('gs-cat').value = g.cat||'otro';
  document.getElementById('gs-valor').value = g.valor||0;
  document.getElementById('gs-fecha').value = g.fecha||'';
  poblarGastosAprobadorSelect();
  document.getElementById('gs-aprobador').value = g.aprobador||'';
  document.getElementById('gs-obs').value = g.obs||'';
  openM('m-gasto');
}

function deleteGasto(id) {
  if (!confirm('¿Eliminar este gasto?')) return;
  loadGastosDB();
  gastosDB.items = gastosDB.items.filter(g=>g.id!==id);
  saveGastosDB();
  renderGastos();
  renderDashboard();
  toast('Gasto eliminado');
}

function verFotoGasto(id) {
  loadGastosDB();
  const g = gastosDB.items.find(x=>x.id===id);
  if (g && g.foto) verFoto(g.foto, 'Comprobante Gasto');
}

// ── FIX NOTIFICACIONES: campanita ──
// El sistema usa localStorage compartido en el mismo browser, no hay multi-sesión.
// Mejora: notificar cuando cambien el conteo de mensajes no leídos (unread count aumenta)
(function fixNotifPoller() {
  // Guardamos snapshot de unread counts para detectar cambios reales
  let _prevUnreadSnapshot = {};

  function getUnreadSnapshot() {
    const snap = {};
    chatDB.convs
      .filter(c => c.participants.includes(currentUser?.user))
      .forEach(c => {
        snap[c.id] = (c.unread && c.unread[currentUser.user]) || 0;
      });
    return snap;
  }

  window.pollNewMessages = function() {
    if (!currentUser) return;
    const prevSnap = _prevUnreadSnapshot;
    loadChatDB();

    const myUser = currentUser.user.trim().toLowerCase();

    // Detect new messages by timestamp (existing logic)
    const newMsgs = chatDB.msgs.filter(m => {
      if ((m.from || '').trim().toLowerCase() === myUser) return false;
      if (m.ts <= _lastSeenMsgTs) return false;
      const conv = chatDB.convs.find(c => c.id === m.convId);
      if (!conv) return false;
      return conv.participants.map(p => p.trim().toLowerCase()).includes(myUser);
    });

    // Also detect increases in unread count (catches edge cases)
    const newSnap = getUnreadSnapshot();
    const unreadIncreases = Object.entries(newSnap).filter(([convId, count]) => {
      const prev = prevSnap[convId] || 0;
      return count > prev;
    });

    _prevUnreadSnapshot = newSnap;

    if (newMsgs.length > 0) {
      _lastSeenMsgTs = Math.max(...newMsgs.map(m => m.ts));
      const byConv = {};
      newMsgs.forEach(m => {
        if (!byConv[m.convId]) byConv[m.convId] = [];
        byConv[m.convId].push(m);
      });
      Object.entries(byConv).forEach(([convId, msgs]) => {
        if (convId === activeChatId && document.visibilityState === 'visible') return;
        const last = msgs[msgs.length - 1];
        const preview = last.text || (last.voice ? '🎤 Nota de voz' : last.attachment ? '📎 Archivo' : 'Mensaje nuevo');
        addNotif(convId, last.from, preview);
      });
      updateChatNavBadge();
      if (activeChatId) renderChatMessages(activeChatId);
      renderChatList();
    } else if (unreadIncreases.length > 0 && newMsgs.length === 0) {
      // Unread count increased without new messages in our window → someone sent while we were away
      unreadIncreases.forEach(([convId]) => {
        if (convId === activeChatId && document.visibilityState === 'visible') return;
        const conv = chatDB.convs.find(c=>c.id===convId);
        const preview = conv?.lastMsgPreview || 'Mensaje nuevo';
        const lastMsg = chatDB.msgs.filter(m=>m.convId===convId).sort((a,b)=>b.ts-a.ts)[0];
        if (lastMsg) {
          const fromUser = lastMsg.from;
          if ((fromUser||'').trim().toLowerCase() !== myUser) {
            addNotif(convId, fromUser, preview);
          }
        }
      });
      updateChatNavBadge();
      renderChatList();
    }
  };
})();

// ── FIX AUDIO: reproducción de notas de voz ──
// Reemplaza playVoiceMsg con versión robusta que maneja múltiples formatos
(function fixAudio() {
  const _activeAudios = {};

  window.playVoiceMsg = function(msgId) {
    const msg = chatDB.msgs.find(m => m.id === msgId);
    if (!msg || !msg.voiceData) {
      toast('Audio no disponible en este mensaje', 'error');
      return;
    }
    const btn = document.getElementById('vplay-' + msgId);

    // Stop any currently playing audio for this msg
    if (_activeAudios[msgId]) {
      try {
        _activeAudios[msgId].pause();
        _activeAudios[msgId].currentTime = 0;
      } catch(e) {}
      delete _activeAudios[msgId];
      if (btn) btn.className = 'ti ti-player-play';
      return;
    }

    try {
      const audio = new Audio(msg.voiceData);
      _activeAudios[msgId] = audio;
      if (btn) btn.className = 'ti ti-player-pause';
      audio.onended = () => {
        delete _activeAudios[msgId];
        if (btn) btn.className = 'ti ti-player-play';
      };
      audio.onerror = (e) => {
        delete _activeAudios[msgId];
        if (btn) btn.className = 'ti ti-player-play';
        console.warn('Audio error:', e);
        // Try to show useful error
        toast('No se pudo reproducir. El formato puede no ser compatible con este navegador.', 'error');
      };
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch(err => {
          delete _activeAudios[msgId];
          if (btn) btn.className = 'ti ti-player-play';
          if (err.name === 'NotAllowedError') {
            toast('Haz clic primero en la pantalla para habilitar el audio', 'error');
          } else {
            toast('Error al reproducir audio: ' + err.message, 'error');
          }
        });
      }
    } catch(e) {
      if (btn) btn.className = 'ti ti-player-play';
      toast('No se pudo reproducir el audio', 'error');
    }
  };
})();

// ── FIX EMOJIS: forzar font que muestre emojis a color ──
(function fixEmojiFont() {
  const style = document.createElement('style');
  style.textContent = `
    .chat-emoji-grid span,
    .post-btn-corazon i.ti-heart, .post-btn-corazon i.ti-heart-filled,
    .bubble-voice-bar,
    .post-btn-corazon, .post-btn-comentar {
      font-family: 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji','Twemoji Mozilla',var(--font) !important;
    }
    /* Asegurar que los emojis en el grid se rendericen bien */
    .chat-emoji-grid {
      font-family: 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji','Twemoji Mozilla', sans-serif !important;
      line-height: 1.3;
    }
    .chat-emoji-grid span {
      font-size: 1.4rem;
      cursor: pointer;
      padding: .1rem;
      border-radius: 4px;
      transition: transform .1s;
      display: inline-block;
    }
    .chat-emoji-grid span:hover { transform: scale(1.25); }
  `;
  document.head.appendChild(style);
})();

// ── DASHBOARD MEJORADO: Banner de corte + gráfica disponibilidad fondo ──
(function patchDashboard() {
  let _chartAportes = null;
  let _chartMiembros = null;
  // Capture original BEFORE overwriting
  const _origRD = window.renderDashboard;

  window.renderDashboard = function() {
    // Call original first
    _origRD && _origRD();

    // ── Corte banner ──
    let corteBanner = document.getElementById('dash-corte-banner');
    if (!corteBanner) {
      const sg = document.getElementById('stats-grid');
      if (sg) {
        corteBanner = document.createElement('div');
        corteBanner.id = 'dash-corte-banner';
        corteBanner.style.cssText = 'margin:.6rem 0 .8rem;';
        sg.parentNode.insertBefore(corteBanner, sg);
      }
    }
    if (corteBanner) {
      const hoy = new Date();
      const opts = {weekday:'long',day:'numeric',month:'long',year:'numeric'};
      corteBanner.innerHTML = `
        <div style="display:flex;align-items:center;gap:.6rem;flex-wrap:wrap">
          <div style="display:inline-flex;align-items:center;gap:.45rem;background:linear-gradient(90deg,#EFF6FF,#F0FDF4);border:1px solid #BFDBFE;border-radius:24px;padding:.35rem 1.1rem;font-size:.8rem;font-weight:700;color:var(--navy);box-shadow:0 1px 4px rgba(37,99,235,.08)">
            <i class="ti ti-calendar-check" style="color:var(--green);font-size:.95rem"></i>
            Corte al ${hoy.toLocaleDateString('es-CO',opts)}
          </div>
          <div style="display:inline-flex;align-items:center;gap:.4rem;background:var(--amber-bg);border:1px solid #FDE68A;border-radius:24px;padding:.35rem 1.1rem;font-size:.8rem;font-weight:600;color:var(--amber)">
            <i class="ti ti-clock" style="font-size:.9rem"></i>
            ${getMes()} ${getAño()}
          </div>
        </div>`;
    }

    // ── Disponibilidad del fondo ──
    let dispCard = document.getElementById('dash-disponibilidad');
    if (!dispCard) {
      const movCard = document.querySelector('#s-dashboard .card:last-of-type');
      if (movCard) {
        dispCard = document.createElement('div');
        dispCard.id = 'dash-disponibilidad';
        dispCard.style.marginTop = '1rem';
        movCard.parentNode.insertBefore(dispCard, movCard);
      }
    }
    if (dispCard) {
      loadGastosDB();
      const totalIngresos = DB.aportes.reduce((s,a)=>s+(a.valor||0),0)
        + DB.onces.reduce((s,o)=>s+(o.valor||0),0)
        + DB.pagos.reduce((s,p)=>s+(p.interes||0),0);
      const presActivos = DB.prestamos.filter(p=>p.estado==='activo');
      const capActivos  = DB.pagos.filter(pg=>presActivos.some(pr=>pr.id===pg.prestamoId)).reduce((s,p)=>s+(p.capital||0),0);
      const totalPrestado = presActivos.reduce((s,p)=>s+(p.monto||0),0);
      const saldoPendiente = totalPrestado - capActivos;
      const totalGastos = gastosDB.items.reduce((s,g)=>s+(g.valor||0),0);
      const disponible = totalIngresos - saldoPendiente - totalGastos;
      const pctPrestado = totalIngresos > 0 ? Math.min(100, Math.round((saldoPendiente/totalIngresos)*100)) : 0;
      const pctGastos   = totalIngresos > 0 ? Math.min(100, Math.round((totalGastos/totalIngresos)*100)) : 0;
      const pctDisp     = Math.max(0, 100 - pctPrestado - pctGastos);
      dispCard.innerHTML = `
        <div class="card">
          <div class="ch"><h3><i class="ti ti-coin" style="color:var(--amber);margin-right:.35rem"></i>Disponibilidad del Fondo</h3><span style="font-size:.72rem;color:var(--muted)">Ingresos menos préstamos activos y gastos</span></div>
          <div class="cb">
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:.8rem;margin-bottom:1.1rem">
              <div style="background:#EFF6FF;border-radius:10px;padding:.7rem .9rem;border:1px solid #BFDBFE">
                <div style="font-size:.72rem;color:#1E40AF;font-weight:600;margin-bottom:.2rem"><i class="ti ti-trending-up"></i> Total Ingresos</div>
                <div style="font-size:1.1rem;font-weight:800;color:#1E40AF">${fmt(totalIngresos)}</div>
                <div style="font-size:.65rem;color:var(--muted)">Aportes + Onces + Intereses</div>
              </div>
              <div style="background:#FEF2F2;border-radius:10px;padding:.7rem .9rem;border:1px solid #FECACA">
                <div style="font-size:.72rem;color:#DC2626;font-weight:600;margin-bottom:.2rem"><i class="ti ti-building-bank"></i> Prestado Activo</div>
                <div style="font-size:1.1rem;font-weight:800;color:#DC2626">${fmt(saldoPendiente)}</div>
                <div style="font-size:.65rem;color:var(--muted)">${presActivos.length} préstamo(s) sin saldar</div>
              </div>
              <div style="background:#FEF3C7;border-radius:10px;padding:.7rem .9rem;border:1px solid #FDE68A">
                <div style="font-size:.72rem;color:#D97706;font-weight:600;margin-bottom:.2rem"><i class="ti ti-receipt"></i> Gastado Fondo</div>
                <div style="font-size:1.1rem;font-weight:800;color:#D97706">${fmt(totalGastos)}</div>
                <div style="font-size:.65rem;color:var(--muted)">${gastosDB.items.length} egreso(s) registrado(s)</div>
              </div>
              <div style="background:${disponible>=0?'#D1FAE5':'#FEF2F2'};border-radius:10px;padding:.7rem .9rem;border:1px solid ${disponible>=0?'#6EE7B7':'#FECACA'}">
                <div style="font-size:.72rem;color:${disponible>=0?'#059669':'#DC2626'};font-weight:600;margin-bottom:.2rem"><i class="ti ti-check"></i> Disponible p/ Prestar</div>
                <div style="font-size:1.1rem;font-weight:800;color:${disponible>=0?'#059669':'#DC2626'}">${fmt(Math.abs(disponible))}${disponible<0?' ⚠':''}</div>
                <div style="font-size:.65rem;color:var(--muted)">Ingresos − Prestado − Gastos</div>
              </div>
            </div>
            <div>
              <div style="font-size:.75rem;font-weight:600;margin-bottom:.4rem;color:var(--text2)">Distribución del fondo</div>
              <div style="height:14px;border-radius:99px;overflow:hidden;display:flex;background:var(--bg2)">
                <div style="width:${pctDisp}%;background:#059669;transition:width .6s;border-radius:99px 0 0 99px" title="Disponible: ${fmt(disponible)}"></div>
                <div style="width:${pctPrestado}%;background:#DC2626;transition:width .6s" title="Prestado: ${fmt(saldoPendiente)}"></div>
                <div style="width:${pctGastos}%;background:#D97706;transition:width .6s;border-radius:0 99px 99px 0" title="Gastos: ${fmt(totalGastos)}"></div>
              </div>
              <div style="display:flex;gap:1rem;margin-top:.45rem;font-size:.7rem;flex-wrap:wrap">
                <span><span style="display:inline-block;width:10px;height:10px;background:#059669;border-radius:2px;margin-right:.25rem"></span>Disponible ${pctDisp}%</span>
                <span><span style="display:inline-block;width:10px;height:10px;background:#DC2626;border-radius:2px;margin-right:.25rem"></span>Prestado ${pctPrestado}%</span>
                <span><span style="display:inline-block;width:10px;height:10px;background:#D97706;border-radius:2px;margin-right:.25rem"></span>Gastos ${pctGastos}%</span>
              </div>
            </div>
          </div>
        </div>`;
    }

    // ── Gráficas profesionales con Chart.js ──
    setTimeout(() => {
      // Chart 1: Aportes por año (bar)
      const cAno = document.getElementById('chart-aportes-anio');
      if (cAno && typeof Chart !== 'undefined') {
        const años = [2022,2023,2024,2025,2026];
        const dataAp = años.map(y => DB.aportes.filter(a=>a.año===y).reduce((s,a)=>s+(a.valor||0),0));
        const dataOc = años.map(y => DB.onces.filter(o=>o.año===y).reduce((s,o)=>s+(o.valor||0),0));
        if (_chartAportes) { _chartAportes.destroy(); }
        _chartAportes = new Chart(cAno, {
          type: 'bar',
          data: {
            labels: años.map(String),
            datasets: [
              { label: 'Aportes', data: dataAp, backgroundColor: 'rgba(30,64,175,.75)', borderRadius: 6, borderSkipped: false },
              { label: 'Onces',   data: dataOc, backgroundColor: 'rgba(5,150,105,.65)',  borderRadius: 6, borderSkipped: false }
            ]
          },
          options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { labels: { font: { size: 11 }, boxWidth: 12 } }, tooltip: { callbacks: { label: ctx => ' ' + fmt(ctx.raw) } } },
            scales: {
              x: { grid: { display: false }, ticks: { font: { size: 11 } } },
              y: { grid: { color: 'rgba(0,0,0,.05)' }, ticks: { callback: v => '$'+(v/1000)+'k', font: { size: 10 } } }
            }
          }
        });
      }
      // Chart 2: Distribución por miembro (doughnut)
      const cMem = document.getElementById('chart-miembros-dist');
      if (cMem && typeof Chart !== 'undefined') {
        const totals = MIEMBROS.map(m => DB.aportes.filter(a=>a.miembroId===m.id).reduce((s,a)=>s+(a.valor||0),0));
        if (_chartMiembros) { _chartMiembros.destroy(); }
        _chartMiembros = new Chart(cMem, {
          type: 'doughnut',
          data: {
            labels: MIEMBROS.map(m=>m.nombre.split(' ')[0]),
            datasets: [{ data: totals, backgroundColor: MIEMBROS.map(m=>m.color), borderWidth: 3, borderColor: '#fff', hoverOffset: 8 }]
          },
          options: {
            responsive: true, maintainAspectRatio: false, cutout: '62%',
            plugins: {
              legend: { position: 'bottom', labels: { font: { size: 11 }, boxWidth: 12, padding: 12 } },
              tooltip: { callbacks: { label: ctx => ' '+ctx.label+': '+fmt(ctx.raw) } }
            }
          }
        });
      }
    }, 80);
  };
})();

// ── INIT: cargar gastos y poblar select en modal ──
(function hookGastosInit() {
  const _origInitApp = window.initApp;
  window.initApp = function() {
    _origInitApp && _origInitApp();
    poblarGastosAprobadorSelect();
    // Set default fecha gasto
    const gsFecha = document.getElementById('gs-fecha');
    if (gsFecha) gsFecha.value = new Date().toISOString().split('T')[0];
    // Trigger dashboard charts after init
    setTimeout(() => { if (typeof renderDashboard === 'function') renderDashboard(); }, 200);
  };
})();

