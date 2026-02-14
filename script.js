/* script.js
   Fetch recipes.json, render grid, implement search, category filters, modal details,
   register offline/online UI, and graceful fallback.
*/

const RECIPES_JSON = './recipes.json'; // place your recipes.json in same folder as index.html
const PLACEHOLDER_IMG = './images/placeholder.jpg'; // create images/placeholder.jpg

// DOM elements
const grid = document.getElementById('grid');
const searchInput = document.getElementById('searchInput');
const categoriesEl = document.getElementById('categories');
const recipeModal = document.getElementById('recipeModal');
const modalBody = document.getElementById('modalBody');
const closeModalBtn = document.getElementById('closeModal');
const modalBackdrop = document.getElementById('modalBackdrop');
const emptyState = document.getElementById('emptyState');
const offlineBanner = document.getElementById('offlineBanner');

let recipes = [];
let categories = new Set();
let activeCategory = 'الكل';
let searchTerm = '';

/* Utility: safe get image path */
function imageFor(recipe){
  if(!recipe || !recipe.image) return PLACEHOLDER_IMG;
  // If image path is already relative (images/...), use it; otherwise fallback
  return recipe.image || PLACEHOLDER_IMG;
}

/* Render category buttons extracted from JSON */
function renderCategories(){
  categoriesEl.innerHTML = '';
  const allBtn = document.createElement('button');
  allBtn.className = 'cat-btn active';
  allBtn.textContent = 'الكل';
  allBtn.dataset.cat = 'الكل';
  categoriesEl.appendChild(allBtn);

  allBtn.addEventListener('click', () => {
    activeCategory = 'الكل';
    updateCategoryButtons();
    renderGrid();
  });

  Array.from(categories).sort().forEach(cat => {
    const btn = document.createElement('button');
    btn.className = 'cat-btn';
    btn.textContent = cat;
    btn.dataset.cat = cat;
    btn.addEventListener('click', () => {
      activeCategory = cat;
      updateCategoryButtons();
      renderGrid();
    });
    categoriesEl.appendChild(btn);
  });
}

function updateCategoryButtons(){
  document.querySelectorAll('.cat-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.cat === activeCategory);
  });
}

/* Render recipe cards */
function renderGrid(){
  const filtered = recipes.filter(r => {
    const matchesSearch = !searchTerm || (r.name && r.name.toLowerCase().includes(searchTerm));
    const matchesCat = activeCategory === 'الكل' || (r.category && r.category === activeCategory);
    return matchesSearch && matchesCat;
  });

  grid.innerHTML = '';
  if(filtered.length === 0){
    emptyState.classList.remove('hidden');
  } else {
    emptyState.classList.add('hidden');
  }

  filtered.forEach(recipe => {
    const card = document.createElement('article');
    card.className = 'card';
    const imgUrl = imageFor(recipe);

    card.innerHTML = `
      <div class="media" style="background-image:url('${imgUrl}')"></div>
      <div class="meta">
        <h3>${escapeHtml(recipe.name || recipe.title || 'بدون اسم')}</h3>
        <div class="cat">${escapeHtml(recipe.category || recipe.page || '')}</div>
        <div class="actions">
          <button class="btn view" data-id="${recipe.id}">عرض الوصفة</button>
        </div>
      </div>
    `;
    grid.appendChild(card);
  });

  // attach view handlers
  document.querySelectorAll('.btn.view').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const id = e.currentTarget.dataset.id;
      const recipe = recipes.find(r => String(r.id) === String(id));
      if(recipe) openModal(recipe);
    });
  });
}

/* Modal: show recipe details */
function openModal(recipe){
  recipeModal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';

  const imgUrl = imageFor(recipe);
  const prep = recipe.prepTime || recipe.time || recipe.prep || '';
  const cook = recipe.cookTime || recipe.cook || '';
  const servings = recipe.servings || recipe.yield || '';

  modalBody.innerHTML = `
    <div class="modal-body">
      <div>
        <div class="modal-image" style="background-image:url('${imgUrl}')"></div>
        <div class="modal-info">
          <h2 id="modalTitle">${escapeHtml(recipe.name || recipe.title || 'بدون اسم')}</h2>
          <div class="meta-row">
            ${prep ? `<span><strong class="kv">وقت التحضير:</strong> ${escapeHtml(prep)}</span>` : ''}
            ${cook ? `<span><strong class="kv">وقت الطهي:</strong> ${escapeHtml(cook)}</span>` : ''}
            ${servings ? `<span><strong class="kv">الكمية:</strong> ${escapeHtml(servings)}</span>` : ''}
          </div>
        </div>
      </div>

      <div>
        ${recipe.description ? `<p class="section-title">الوصف</p><p>${escapeHtml(recipe.description)}</p>` : ''}
        ${Array.isArray(recipe.ingredients) ? `<p class="section-title">المكونات</p><div class="ingredients"><ul>${recipe.ingredients.map(i => `<li>${escapeHtml(i)}</li>`).join('')}</ul></div>` : ''}
        ${recipe.instructions ? `<p class="section-title">طريقة التحضير</p><div class="instructions"><ol>${(Array.isArray(recipe.instructions) ? recipe.instructions : String(recipe.instructions).split('\\n')).map(s => `<li>${escapeHtml(s)}</li>`).join('')}</ol></div>` : ''}
      </div>
    </div>
  `;
}

/* Close modal */
function closeModal(){
  recipeModal.classList.add('hidden');
  document.body.style.overflow = '';
  modalBody.innerHTML = '';
}

/* Escape HTML to avoid injection */
function escapeHtml(str){
  if(!str && str !== 0) return '';
  return String(str)
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;')
    .replace(/'/g,'&#039;');
}

/* Fetch recipes.json with cache fallback */
async function loadRecipes(){
  try {
    const res = await fetch(RECIPES_JSON, {cache: 'no-cache'});
    if(!res.ok) throw new Error('شبكة غير متاحة');
    const data = await res.json();
    recipes = Array.isArray(data) ? data : (data.recipes || []);
    // Normalize: ensure each recipe has id and name/title
    recipes = recipes.map((r, idx) => {
      return Object.assign({ id: r.id ?? idx+1 }, r);
    });

    // extract categories automatically
    categories = new Set(recipes.map(r => r.category).filter(Boolean));
    renderCategories();
    renderGrid();
  } catch (err) {
    console.warn('فشل تحميل recipes.json:', err);
    // Try to read from cache via fetch without network (service worker may serve cached file)
    try {
      const res = await fetch(RECIPES_JSON);
      const data = await res.json();
      recipes = Array.isArray(data) ? data : (data.recipes || []);
      categories = new Set(recipes.map(r => r.category).filter(Boolean));
      renderCategories();
      renderGrid();
    } catch (err2) {
      console.error('لا توجد وصفات متاحة', err2);
      grid.innerHTML = '<p class="empty-state">لا توجد وصفات متاحة حالياً. تأكد من وجود ملف recipes.json في نفس المجلد.</p>';
    }
  }
}

/* Search handler */
searchInput.addEventListener('input', (e) => {
  searchTerm = e.target.value.trim().toLowerCase();
  renderGrid();
});

/* Modal close events */
closeModalBtn.addEventListener('click', closeModal);
modalBackdrop.addEventListener('click', closeModal);
window.addEventListener('keydown', (e) => {
  if(e.key === 'Escape') closeModal();
});

/* Online/offline UI */
function updateOnlineStatus(){
  if(navigator.onLine){
    offlineBanner.classList.add('hidden');
  } else {
    offlineBanner.classList.remove('hidden');
  }
}
window.addEventListener('online', updateOnlineStatus);
window.addEventListener('offline', updateOnlineStatus);

/* Initialize */
updateOnlineStatus();
loadRecipes();
