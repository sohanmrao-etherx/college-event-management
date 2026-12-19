
const STORAGE_KEYS = {
  ADMINS: 'cem_admins',
  STUDENTS: 'cem_students',
  EVENTS: 'cem_events',
  SESSION: 'cem_session'
};

// Default SVG placeholder poster (works offline)
const DEFAULT_POSTER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='340' viewBox='0 0 600 340'%3E%3Crect fill='%231e3a8a' width='600' height='340'/%3E%3Ctext fill='%23ffffff' font-family='sans-serif' font-size='28' font-weight='bold' x='50%25' y='50%25' text-anchor='middle' dominant-baseline='middle'%3ECollege Event Poster%3C/text%3E%3C/svg%3E";

// ---------- Storage Helpers (Replace with Firebase later) ----------
function getData(key, fallback = []) {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch {
    return fallback;
  }
}

function setData(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function getEvents() {
  return getData(STORAGE_KEYS.EVENTS, []);
}

function saveEvents(events) {
  setData(STORAGE_KEYS.EVENTS, events);
}

function getSession() {
  return getData(STORAGE_KEYS.SESSION, null);
}

function setSession(session) {
  localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session));
}

function logout() {
  localStorage.removeItem(STORAGE_KEYS.SESSION);
  window.location.href = 'login.html';
}

// ---------- Validation & UI Helpers ----------
function showAlert(id, message, type = 'info') {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = message;
  el.className = `alert alert-${type} show`;
  el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function isValidGoogleFormUrl(url) {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.toLowerCase();
    return (
      parsed.protocol === 'https:' &&
      (host.includes('docs.google.com') || host === 'forms.gle')
    );
  } catch {
    return false;
  }
}

function formatDate(dateStr) {
  if (!dateStr) return 'TBA';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function getStatusBadge(status) {
  if (status === 'open') return '<span class="badge badge-open">Registration Open</span>';
  if (status === 'closed') return '<span class="badge badge-closed">Registration Closed</span>';
  return '<span class="badge badge-completed">Event Completed</span>';
}

// Read uploaded image as Base64 Data URL for LocalStorage
function readImageAsDataURL(fileInput, callback) {
  const file = fileInput.files[0];
  if (!file) {
    callback(null);
    return;
  }
  if (!file.type.startsWith('image/')) {
    callback(null, 'Please select a valid image file (JPG, PNG, WEBP).');
    return;
  }
  // Keep file size reasonable for LocalStorage (~1.5 MB max)
  if (file.size > 1.5 * 1024 * 1024) {
    callback(null, 'Image size must be under 1.5 MB for LocalStorage.');
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => callback(e.target.result);
  reader.onerror = () => callback(null, 'Failed to read image file.');
  reader.readAsDataURL(file);
}

// Protect role-specific pages
function requireRole(role) {
  const session = getSession();
  if (!session || session.role !== role) {
    window.location.href = 'login.html';
    return null;
  }
  return session;
}

// ---------- Page Initializers ----------

// 1. Login & Registration (login.html)
function initLoginPage() {
  const adminForm = document.getElementById('adminAuthForm');
  const studentForm = document.getElementById('studentAuthForm');
  if (!adminForm || !studentForm) return;

  let currentRole = 'student';
  let currentMode = 'login';

  const roleTabs = document.querySelectorAll('[data-role-tab]');
  const modeTabs = document.querySelectorAll('[data-mode-tab]');
  const studentRegFields = document.getElementById('studentRegFields');
  const adminSubmitBtn = document.getElementById('adminSubmitBtn');
  const studentSubmitBtn = document.getElementById('studentSubmitBtn');

  function updateUI() {
    roleTabs.forEach((b) => b.classList.toggle('active', b.dataset.roleTab === currentRole));
    modeTabs.forEach((b) => b.classList.toggle('active', b.dataset.modeTab === currentMode));

    adminForm.classList.toggle('hidden', currentRole !== 'admin');
    studentForm.classList.toggle('hidden', currentRole !== 'student');
    studentRegFields.classList.toggle('hidden', currentMode !== 'register');

    adminSubmitBtn.textContent = currentMode === 'login' ? 'Admin Login' : 'Register Admin';
    studentSubmitBtn.textContent = currentMode === 'login' ? 'Student Login' : 'Register Student';
  }

  roleTabs.forEach((btn) =>
    btn.addEventListener('click', () => {
      currentRole = btn.dataset.roleTab;
      updateUI();
    })
  );

  modeTabs.forEach((btn) =>
    btn.addEventListener('click', () => {
      currentMode = btn.dataset.modeTab;
      updateUI();
    })
  );

  // Admin Login / Register
  adminForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const username = document.getElementById('adminUsername').value.trim();
    const password = document.getElementById('adminPassword').value.trim();
    if (!username || !password) {
      return showAlert('authAlert', 'Please enter username and password.', 'error');
    }

    const admins = getData(STORAGE_KEYS.ADMINS, []);

    if (currentMode === 'register') {
      if (admins.some((a) => a.username.toLowerCase() === username.toLowerCase())) {
        return showAlert('authAlert', 'Admin username already exists.', 'error');
      }
      admins.push({ username, password });
      setData(STORAGE_KEYS.ADMINS, admins);
      showAlert('authAlert', 'Admin registered successfully! You can now log in.', 'success');
      currentMode = 'login';
      updateUI();
      adminForm.reset();
    } else {
      const found = admins.find(
        (a) => a.username.toLowerCase() === username.toLowerCase() && a.password === password
      );
      if (!found) {
        return showAlert('authAlert', 'Invalid admin username or password.', 'error');
      }
      setSession({ role: 'admin', username: found.username, name: found.username });
      window.location.href = 'admin-dashboard.html';
    }
  });

  // Student Login / Register
  studentForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const usn = document.getElementById('studentUsn').value.trim().toUpperCase();
    const pin = document.getElementById('studentPin').value.trim();

    if (!usn || !/^\d{6}$/.test(pin)) {
      return showAlert('authAlert', 'Enter a valid USN and exactly a 6-digit PIN.', 'error');
    }

    const students = getData(STORAGE_KEYS.STUDENTS, []);

    if (currentMode === 'register') {
      const name = document.getElementById('studentName').value.trim();
      const dept = document.getElementById('studentDept').value.trim();
      const year = document.getElementById('studentYear').value;
      const sem = document.getElementById('studentSem').value;

      if (!name || !dept || !year || !sem) {
        return showAlert('authAlert', 'Please fill in all student registration fields.', 'error');
      }
      if (students.some((s) => s.usn === usn)) {
        return showAlert('authAlert', 'A student with this USN is already registered.', 'error');
      }
      students.push({ usn, name, dept, year, sem, pin });
      setData(STORAGE_KEYS.STUDENTS, students);
      showAlert('authAlert', 'Student registered successfully! You can now log in.', 'success');
      currentMode = 'login';
      updateUI();
      studentForm.reset();
    } else {
      const found = students.find((s) => s.usn === usn && s.pin === pin);
      if (!found) {
        return showAlert('authAlert', 'Invalid USN or 6-digit PIN.', 'error');
      }
      setSession({ role: 'student', usn: found.usn, name: found.name, dept: found.dept });
      window.location.href = 'student-dashboard.html';
    }
  });

  updateUI();
}

// 2. Admin Dashboard (admin-dashboard.html)
function initAdminDashboard() {
  const session = requireRole('admin');
  if (!session) return;

  document.getElementById('adminNameDisplay').textContent = session.username;

  const events = getEvents();
  const total = events.length;
  const upcoming = events.filter((e) => e.status !== 'completed').length;
  const completed = events.filter((e) => e.status === 'completed').length;
  const open = events.filter((e) => e.status === 'open').length;

  document.getElementById('statTotal').textContent = total;
  document.getElementById('statUpcoming').textContent = upcoming;
  document.getElementById('statCompleted').textContent = completed;
  document.getElementById('statOpen').textContent = open;

  const tbody = document.getElementById('recentEventsBody');
  if (events.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5">No events created yet. Click "Create Event" to publish your first event.</td></tr>';
    return;
  }

  tbody.innerHTML = events
    .slice()
    .reverse()
    .slice(0, 5)
    .map(
      (ev) => `
      <tr>
        <td><strong>${ev.name}</strong></td>
        <td>${ev.category}</td>
        <td>${formatDate(ev.date)}</td>
        <td>${getStatusBadge(ev.status)}</td>
        <td>
          <a href="${ev.googleFormUrl}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">Open Form</a>
        </td>
      </tr>`
    )
    .join('');
}

// 3. Create / Edit Event Page (create-event.html)
function initCreateEventPage() {
  const session = requireRole('admin');
  if (!session) return;

  document.getElementById('adminNameDisplay').textContent = session.username;

  const form = document.getElementById('eventForm');
  const posterInput = document.getElementById('eventPoster');
  const posterPreview = document.getElementById('posterPreview');
  const params = new URLSearchParams(window.location.search);
  const editId = params.get('edit');

  let existingPoster = null;

  if (editId) {
    const ev = getEvents().find((e) => e.id === editId);
    if (ev) {
      document.getElementById('pageHeading').textContent = 'Edit Event';
      document.getElementById('submitEventBtn').textContent = 'Update Event';
      document.getElementById('eventName').value = ev.name;
      document.getElementById('eventCategory').value = ev.category;
      document.getElementById('eventDesc').value = ev.description;
      document.getElementById('eventDate').value = ev.date;
      document.getElementById('eventTime').value = ev.time;
      document.getElementById('eventVenue').value = ev.venue;
      document.getElementById('eventDeadline').value = ev.deadline;
      document.getElementById('maxParticipants').value = ev.maxParticipants || '';
      document.getElementById('googleFormUrl').value = ev.googleFormUrl;
      document.getElementById('sheetUrl').value = ev.sheetUrl || '';
      existingPoster = ev.poster;
      if (existingPoster) {
        posterPreview.src = existingPoster;
        posterPreview.classList.remove('hidden');
      }
    }
  }

  posterInput.addEventListener('change', () => {
    readImageAsDataURL(posterInput, (dataUrl, err) => {
      if (err) {
        showAlert('formAlert', err, 'error');
        posterInput.value = '';
        return;
      }
      if (dataUrl) {
        posterPreview.src = dataUrl;
        posterPreview.classList.remove('hidden');
      }
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const googleFormUrl = document.getElementById('googleFormUrl').value.trim();
    if (!isValidGoogleFormUrl(googleFormUrl)) {
      return showAlert(
        'formAlert',
        'Please enter a valid HTTPS Google Form link (docs.google.com/forms/... or forms.gle/...).',
        'error'
      );
    }

    const sheetUrl = document.getElementById('sheetUrl').value.trim();

    readImageAsDataURL(posterInput, (newPoster, err) => {
      if (err) return showAlert('formAlert', err, 'error');

      const events = getEvents();
      const eventData = {
        id: editId || 'evt_' + Date.now(),
        name: document.getElementById('eventName').value.trim(),
        category: document.getElementById('eventCategory').value,
        description: document.getElementById('eventDesc').value.trim(),
        date: document.getElementById('eventDate').value,
        time: document.getElementById('eventTime').value,
        venue: document.getElementById('eventVenue').value.trim(),
        deadline: document.getElementById('eventDeadline').value,
        maxParticipants: document.getElementById('maxParticipants').value.trim(),
        googleFormUrl,
        sheetUrl,
        poster: newPoster || existingPoster || DEFAULT_POSTER,
        status: editId ? (events.find((x) => x.id === editId)?.status || 'open') : 'open'
      };

      if (editId) {
        const idx = events.findIndex((x) => x.id === editId);
        if (idx !== -1) events[idx] = eventData;
        saveEvents(events);
        showAlert('formAlert', 'Event updated successfully! Redirecting...', 'success');
      } else {
        events.push(eventData);
        saveEvents(events);
        showAlert('formAlert', 'Event published successfully! It is now visible to students.', 'success');
        form.reset();
        posterPreview.classList.add('hidden');
      }

      setTimeout(() => {
        window.location.href = 'manage-events.html';
      }, 900);
    });
  });
}

// 4. Manage Events Page (manage-events.html)
function initManageEventsPage() {
  const session = requireRole('admin');
  if (!session) return;

  document.getElementById('adminNameDisplay').textContent = session.username;
  const tbody = document.getElementById('manageEventsBody');

  function render() {
    const events = getEvents();
    if (events.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6">No events found. Create one to get started.</td></tr>';
      return;
    }

    tbody.innerHTML = events
      .map(
        (ev) => `
      <tr>
        <td><strong>${ev.name}</strong><br><small style="color:#64748b">${ev.venue}</small></td>
        <td><span class="badge badge-category">${ev.category}</span></td>
        <td>${formatDate(ev.date)}<br><small>${ev.time}</small></td>
        <td>${getStatusBadge(ev.status)}</td>
        <td>
          <a href="${ev.googleFormUrl}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">Form</a>
          ${
            ev.sheetUrl
              ? `<a href="${ev.sheetUrl}" target="_blank" rel="noopener" class="btn btn-accent btn-sm">Sheet</a>`
              : ''
          }
        </td>
        <td>
          <div class="action-btns">
            <a href="create-event.html?edit=${ev.id}" class="btn btn-primary btn-sm">Edit</a>
            ${
              ev.status === 'open'
                ? `<button class="btn btn-warning btn-sm" onclick="updateEventStatus('${ev.id}','closed')">Close Reg</button>`
                : `<button class="btn btn-success btn-sm" onclick="updateEventStatus('${ev.id}','open')">Open Reg</button>`
            }
            ${
              ev.status !== 'completed'
                ? `<button class="btn btn-outline btn-sm" onclick="updateEventStatus('${ev.id}','completed')">Mark Done</button>`
                : ''
            }
            <button class="btn btn-danger btn-sm" onclick="deleteEvent('${ev.id}')">Delete</button>
          </div>
        </td>
      </tr>`
      )
      .join('');
  }

  window.updateEventStatus = function (id, newStatus) {
    const events = getEvents();
    const ev = events.find((x) => x.id === id);
    if (!ev) return;
    ev.status = newStatus;
    saveEvents(events);
    showAlert('manageAlert', `Event status updated to "${newStatus}".`, 'success');
    render();
  };

  window.deleteEvent = function (id) {
    if (!confirm('Are you sure you want to delete this event?')) return;
    const events = getEvents().filter((x) => x.id !== id);
    saveEvents(events);
    showAlert('manageAlert', 'Event deleted successfully.', 'success');
    render();
  };

  render();
}

// 5. Student Dashboard (student-dashboard.html)
function initStudentDashboard() {
  const session = requireRole('student');
  if (!session) return;

  document.getElementById('studentNameDisplay').textContent = `${session.name} (${session.usn})`;

  const grid = document.getElementById('eventsGrid');
  const searchInput = document.getElementById('searchInput');
  const categoryFilter = document.getElementById('categoryFilter');

  function render() {
    const query = searchInput.value.trim().toLowerCase();
    const category = categoryFilter.value;
    const events = getEvents().filter((ev) => {
      const matchesQuery =
        ev.name.toLowerCase().includes(query) ||
        ev.description.toLowerCase().includes(query) ||
        ev.venue.toLowerCase().includes(query);
      const matchesCat = category === 'All' || ev.category === category;
      return matchesQuery && matchesCat;
    });

    if (events.length === 0) {
      grid.innerHTML = '<div class="card"><p>No events match your search or no events have been published yet.</p></div>';
      return;
    }

    grid.innerHTML = events
      .map(
        (ev) => `
      <div class="event-card">
        <img class="event-poster" src="${ev.poster || DEFAULT_POSTER}" alt="${ev.name}">
        <div class="event-body">
          <div class="event-meta-top">
            <span class="badge badge-category">${ev.category}</span>
            ${getStatusBadge(ev.status)}
          </div>
          <h3 class="event-title">${ev.name}</h3>
          <div class="event-info">
            📅 ${formatDate(ev.date)} • ⏰ ${ev.time}<br>
            📍 ${ev.venue}
          </div>
          <p class="event-desc">${ev.description}</p>
          <a href="event-details.html?id=${ev.id}" class="btn btn-primary">View Details</a>
        </div>
      </div>`
      )
      .join('');
  }

  searchInput.addEventListener('input', render);
  categoryFilter.addEventListener('change', render);
  render();
}

// 6. Event Details Page (event-details.html)
function initEventDetailsPage() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  const container = document.getElementById('eventDetailsContainer');
  const ev = getEvents().find((x) => x.id === id);

  if (!ev) {
    container.innerHTML = '<div class="card"><p>Event not found. <a href="student-dashboard.html" style="color:#1e3a8a;font-weight:600">Back to Events</a></p></div>';
    return;
  }

  const isOpen = ev.status === 'open';
  container.innerHTML = `
    <div class="card">
      <div class="details-layout">
        <img class="details-poster" src="${ev.poster || DEFAULT_POSTER}" alt="${ev.name}">
        <div>
          <div class="event-meta-top" style="justify-content:flex-start">
            <span class="badge badge-category">${ev.category}</span>
            ${getStatusBadge(ev.status)}
          </div>
          <h1 style="font-size:1.8rem;margin:0.5rem 0 1rem;color:var(--primary)">${ev.name}</h1>
          <p style="white-space:pre-line;color:#334155">${ev.description}</p>
          <div class="details-meta">
            <div><strong>Date:</strong><br>${formatDate(ev.date)}</div>
            <div><strong>Time:</strong><br>${ev.time}</div>
            <div><strong>Venue:</strong><br>${ev.venue}</div>
            <div><strong>Registration Deadline:</strong><br>${formatDate(ev.deadline)}</div>
            ${ev.maxParticipants ? `<div><strong>Max Participants:</strong><br>${ev.maxParticipants}</div>` : ''}
          </div>
          <div style="display:flex;gap:1rem;flex-wrap:wrap;align-items:center">
            ${
              isOpen
                ? `<a href="${ev.googleFormUrl}" target="_blank" rel="noopener" class="btn btn-success">Register Now (Google Form)</a>`
                : `<button class="btn btn-outline" disabled>Registration ${ev.status === 'closed' ? 'Closed' : 'Completed'}</button>`
            }
            <a href="student-dashboard.html" class="btn btn-outline">Back to Events</a>
          </div>
        </div>
      </div>
    </div>
  `;
}

// Auto-run matching initializer based on body data-page attribute
document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.page;
  if (page === 'login') initLoginPage();
  if (page === 'admin-dashboard') initAdminDashboard();
  if (page === 'create-event') initCreateEventPage();
  if (page === 'manage-events') initManageEventsPage();
  if (page === 'student-dashboard') initStudentDashboard();
  if (page === 'event-details') initEventDetailsPage();
});
