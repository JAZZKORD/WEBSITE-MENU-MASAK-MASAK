// ===== STATE =====
let allMeals = [];
let displayedMeals = [];
let favorites = JSON.parse(localStorage.getItem('mealFavs') || '[]');
let sortAsc = true;
let currentCategory = 'all';
let randomMealData = null;

// Pagination
const PAGE_SIZE = 6;
let currentPage = 1;
let totalPages = 1;

// ===== INIT =====
window.addEventListener('DOMContentLoaded', () => {
  loadRandom();
});

// ===== SEARCH =====
async function getMeals() {
  const keyword = document.getElementById("search").value.trim();
  if (!keyword) { showToast("Masukkan kata kunci terlebih dahulu 🔍"); return; }
  await fetchMeals(keyword);
}

async function fetchMeals(keyword) {
  showSkeleton(true);
  clearResults();

  try {
    const response = await fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${keyword}`);
    const data = await response.json();
    showSkeleton(false);

    if (!data.meals) {
      document.getElementById('emptyState').style.display = 'block';
      document.getElementById('statsBar').style.display = 'none';
      return;
    }

    allMeals = data.meals;
    displayedMeals = [...allMeals];
    currentPage = 1;
    renderPage();
  } catch (err) {
    showSkeleton(false);
    showToast("Gagal mengambil data. Cek koneksi internet. ❌");
  }
}

// ===== PAGINATION RENDER =====
function renderPage() {
  const grid = document.getElementById("result");
  const empty = document.getElementById('emptyState');
  const stats = document.getElementById('statsBar');
  const pagination = document.getElementById('pagination');

  grid.innerHTML = '';
  empty.style.display = 'none';

  if (!displayedMeals || displayedMeals.length === 0) {
    empty.style.display = 'block';
    stats.style.display = 'none';
    pagination.style.display = 'none';
    return;
  }

  totalPages = Math.ceil(displayedMeals.length / PAGE_SIZE);
  const start = (currentPage - 1) * PAGE_SIZE;
  const pageMeals = displayedMeals.slice(start, start + PAGE_SIZE);

  stats.style.display = 'flex';
  document.getElementById('statsText').textContent =
    `${displayedMeals.length} resep ditemukan — Halaman ${currentPage} dari ${totalPages}`;

  pageMeals.forEach((meal, i) => {
    const isFav = favorites.includes(meal.idMeal);
    const card = document.createElement('div');
    card.className = 'card';
    card.style.animationDelay = `${i * 0.06}s`;
    card.innerHTML = `
      <div class="card-img-wrap">
        <img src="${meal.strMealThumb}" alt="${meal.strMeal}" loading="lazy">
        <span class="card-badge">${meal.strArea || 'World'}</span>
        <button class="card-fav ${isFav ? 'active' : ''}" onclick="toggleFav(event, '${meal.idMeal}', this)" title="Favorit">
          ${isFav ? '❤️' : '🤍'}
        </button>
      </div>
      <div class="card-body">
        <div class="card-category">${meal.strCategory || 'Meal'}</div>
        <div class="card-title">${meal.strMeal}</div>
        <div class="card-footer">
          <span class="card-area">🌍 ${meal.strArea || 'International'}</span>
          <span class="card-view">Lihat resep →</span>
        </div>
      </div>
    `;
    card.addEventListener('click', (e) => {
      if (!e.target.closest('.card-fav')) openModal(meal);
    });
    grid.appendChild(card);
  });

  // Render pagination controls
  if (totalPages > 1) {
    pagination.style.display = 'flex';
    renderPaginationControls();
  } else {
    pagination.style.display = 'none';
  }
}

function renderPaginationControls() {
  document.getElementById('btnPrev').disabled = currentPage === 1;
  document.getElementById('btnNext').disabled = currentPage === totalPages;

  const pageNumbers = document.getElementById('pageNumbers');
  pageNumbers.innerHTML = '';

  let start = Math.max(1, currentPage - 2);
  let end = Math.min(totalPages, start + 4);
  if (end - start < 4) start = Math.max(1, end - 4);

  if (start > 1) {
    pageNumbers.innerHTML += `<button class="page-num" onclick="goToPage(1)">1</button>`;
    if (start > 2) pageNumbers.innerHTML += `<span style="color:var(--ink-muted);padding:0 4px">…</span>`;
  }
  for (let i = start; i <= end; i++) {
    pageNumbers.innerHTML += `<button class="page-num ${i === currentPage ? 'active' : ''}" onclick="goToPage(${i})">${i}</button>`;
  }
  if (end < totalPages) {
    if (end < totalPages - 1) pageNumbers.innerHTML += `<span style="color:var(--ink-muted);padding:0 4px">…</span>`;
    pageNumbers.innerHTML += `<button class="page-num" onclick="goToPage(${totalPages})">${totalPages}</button>`;
  }
}

function changePage(dir) {
  goToPage(currentPage + dir);
}

function goToPage(page) {
  currentPage = page;
  renderPage();
  document.getElementById('statsBar').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ===== RANDOM MEAL — Combined 2 API endpoints =====
async function loadRandom() {
  const card = document.getElementById('randomCard');
  const spinner = document.getElementById('randomSpinner');
  if (spinner) spinner.style.display = 'inline';

  card.innerHTML = `<div class="random-skeleton" style="grid-column:1/-1;min-height:280px"></div>`;

  try {
    // API endpoint 1: random meal
    const res1 = await fetch('https://www.themealdb.com/api/json/v1/1/random.php');
    const data1 = await res1.json();
    const meal = data1.meals[0];
    randomMealData = meal;

    // API endpoint 2: filter by area to get total count (combined API)
    const res2 = await fetch(`https://www.themealdb.com/api/json/v1/1/filter.php?a=${encodeURIComponent(meal.strArea)}`);
    const data2 = await res2.json();
    const areaCount = data2.meals ? data2.meals.length : '?';

    if (spinner) spinner.style.display = 'none';

    const isFav = favorites.includes(meal.idMeal);
    const shortDesc = meal.strInstructions
      ? meal.strInstructions.replace(/\r?\n/g, ' ').slice(0, 180) + '...'
      : 'Tidak ada deskripsi tersedia.';

    card.innerHTML = `
      <img class="random-img" src="${meal.strMealThumb}" alt="${meal.strMeal}">
      <div class="random-info">
        <div class="random-badge">✨ Meal of the Day</div>
        <div class="random-meal-title">${meal.strMeal}</div>
        <div class="random-meta">
          <span class="random-meta-item">🌍 ${meal.strArea || 'International'}</span>
          <span class="random-meta-item">🥘 ${meal.strCategory}</span>
          <span class="random-meta-item">📋 ${areaCount} resep ${meal.strArea}</span>
        </div>
        <div class="random-desc">${shortDesc}</div>
        <div class="random-actions">
          <button class="btn-see-recipe" onclick="openModal(randomMealData)">Lihat Resep Lengkap</button>
          <button class="btn-fav-random" id="btnFavRandom" onclick="toggleFavRandom(this, '${meal.idMeal}')">
            ${isFav ? '❤️ Disimpan' : '🤍 Simpan'}
          </button>
        </div>
      </div>
    `;
  } catch (e) {
    if (spinner) spinner.style.display = 'none';
    card.innerHTML = `<div style="grid-column:1/-1;display:flex;align-items:center;justify-content:center;padding:48px;color:var(--ink-muted)">Gagal memuat. Coba lagi.</div>`;
    showToast("Gagal memuat resep acak ❌");
  }
}

function toggleFavRandom(btn, id) {
  const idx = favorites.indexOf(id);
  if (idx === -1) {
    favorites.push(id);
    btn.innerHTML = '❤️ Disimpan';
    showToast("Ditambahkan ke favorit ❤️");
  } else {
    favorites.splice(idx, 1);
    btn.innerHTML = '🤍 Simpan';
    showToast("Dihapus dari favorit");
  }
  localStorage.setItem('mealFavs', JSON.stringify(favorites));
}

// ===== QUICK SEARCH =====
function quickSearch(term) {
  document.getElementById('search').value = term;
  document.getElementById('btnClear').style.display = 'flex';
  getMeals();
}

// ===== FILTER CATEGORY =====
async function filterCategory(cat) {
  document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
  event.target.classList.add('active');
  currentCategory = cat;

  if (cat === 'all') {
    if (allMeals.length > 0) {
      displayedMeals = [...allMeals];
      currentPage = 1;
      renderPage();
    }
    return;
  }

  showSkeleton(true);
  clearResults();

  try {
    const res = await fetch(`https://www.themealdb.com/api/json/v1/1/filter.php?c=${cat}`);
    const data = await res.json();
    showSkeleton(false);
    if (!data.meals) { document.getElementById('emptyState').style.display = 'block'; return; }

    const limited = data.meals.slice(0, 18);
    const detailed = await Promise.all(
      limited.map(m => fetch(`https://www.themealdb.com/api/json/v1/1/lookup.php?i=${m.idMeal}`)
        .then(r => r.json()).then(d => d.meals[0]))
    );
    allMeals = detailed;
    displayedMeals = [...allMeals];
    currentPage = 1;
    renderPage();
  } catch {
    showSkeleton(false);
    showToast("Gagal memuat kategori ❌");
  }
}

// ===== SORT =====
function toggleSort() {
  sortAsc = !sortAsc;
  document.getElementById('sortLabel').textContent = sortAsc ? 'A–Z' : 'Z–A';
  displayedMeals = [...displayedMeals].sort((a, b) =>
    sortAsc ? a.strMeal.localeCompare(b.strMeal) : b.strMeal.localeCompare(a.strMeal)
  );
  currentPage = 1;
  renderPage();
}

// ===== FAVORITES =====
function toggleFav(e, id, btn) {
  e.stopPropagation();
  const idx = favorites.indexOf(id);
  if (idx === -1) {
    favorites.push(id);
    btn.innerHTML = '❤️';
    btn.classList.add('active');
    showToast("Ditambahkan ke favorit ❤️");
  } else {
    favorites.splice(idx, 1);
    btn.innerHTML = '🤍';
    btn.classList.remove('active');
    showToast("Dihapus dari favorit");
  }
  localStorage.setItem('mealFavs', JSON.stringify(favorites));
}

// ===== MODAL =====
function openModal(meal) {
  if (!meal) return;
  const overlay = document.getElementById('modalOverlay');
  const content = document.getElementById('modalContent');

  const ingredients = [];
  for (let i = 1; i <= 20; i++) {
    const ing = meal[`strIngredient${i}`];
    const mea = meal[`strMeasure${i}`];
    if (ing && ing.trim()) ingredients.push(`${mea ? mea.trim() + ' ' : ''}${ing.trim()}`);
  }

  const ingHTML = ingredients.map(i => `<div class="modal-ingredient">${i}</div>`).join('');
  const instructions = meal.strInstructions || '';
  const short = instructions.length > 600 ? instructions.slice(0, 600) + '...' : instructions;

  content.innerHTML = `
    <img class="modal-img" src="${meal.strMealThumb}" alt="${meal.strMeal}">
    <div class="modal-body">
      <div class="modal-cat">${meal.strCategory || ''}</div>
      <div class="modal-title">${meal.strMeal}</div>
      <div class="modal-area">🌍 ${meal.strArea || 'International'} Cuisine</div>
      <div class="modal-tags">
        ${meal.strTags ? meal.strTags.split(',').map(t => `<span class="modal-tag">${t.trim()}</span>`).join('') : ''}
        <span class="modal-tag">🥘 ${meal.strCategory}</span>
      </div>
      <div class="modal-section-title">Bahan-bahan (${ingredients.length})</div>
      <div class="modal-ingredients">${ingHTML}</div>
      <div class="modal-section-title">Cara Membuat</div>
      <div class="modal-instructions">${short.replace(/\n/g, '<br>')}</div>
      ${meal.strYoutube ? `<a class="modal-yt" href="${meal.strYoutube}" target="_blank">▶ Tonton di YouTube</a>` : ''}
    </div>
  `;

  overlay.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('open');
  document.body.style.overflow = '';
}

document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); closeAbout(); } });

// ===== ABOUT =====
function openAbout() {
  document.getElementById('aboutOverlay').classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeAbout() {
  document.getElementById('aboutOverlay').classList.remove('open');
  document.body.style.overflow = '';
}

// ===== HELPERS =====
function showSkeleton(show) {
  document.getElementById('skeletonGrid').style.display = show ? 'grid' : 'none';
}

function clearResults() {
  document.getElementById('result').innerHTML = '';
  document.getElementById('emptyState').style.display = 'none';
  document.getElementById('statsBar').style.display = 'none';
  document.getElementById('pagination').style.display = 'none';
}

function onSearchInput() {
  const val = document.getElementById('search').value;
  document.getElementById('btnClear').style.display = val ? 'flex' : 'none';
}

function clearSearch() {
  document.getElementById('search').value = '';
  document.getElementById('btnClear').style.display = 'none';
  clearResults();
  allMeals = [];
  displayedMeals = [];
  document.getElementById('search').focus();
}

let toastTimer;
function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
}