/* =====================================================================
   THOR FIT - app.js
   Conecta index.html con Supabase (planes, promo y novedades).
   Si Supabase no está configurado o falla, muestra datos de ejemplo
   para que la web siempre se vea completa.
   ===================================================================== */

/* ---------------------------------------------------------------------
   1. CONFIGURACIÓN (reemplazá estos valores)
   ---------------------------------------------------------------------
   En Supabase: Project Settings > API.
   - SUPABASE_URL: "Project URL"        (ej: https://abcdxyz.supabase.co)
   - SUPABASE_ANON_KEY: clave "anon public" (es segura para el frontend
     mientras tengas activado RLS, como en el SQL del final del archivo).
   NUNCA pegues acá la clave "service_role".
--------------------------------------------------------------------- */
const SUPABASE_URL = "TU_SUPABASE_URL";
const SUPABASE_ANON_KEY = "TU_SUPABASE_ANON_KEY";

// Número de WhatsApp centralizado (código de país + 9 + área + número, sin signos)
const WHATSAPP_NUMBER = "5491156976035";

/* ---------------------------------------------------------------------
   2. DATOS DE EJEMPLO (modo demo / fallback)
   Los precios y textos son ilustrativos: reemplazalos cargando tus datos
   reales en Supabase.
--------------------------------------------------------------------- */
const DEMO_PROMO = {
  titulo: "Promo de arranque: consultá tu primer pase",
  detalle: "Pedí tu pase de prueba y conocé el gimnasio sin compromiso.",
};

const DEMO_PLANES = [
  { id: "demo-1", nombre: "Pase Libre Mensual", precio: 30000, descripcion: "Entrená todos los días que quieras, en el horario que quieras.", destacado: true, orden: 1 },
  { id: "demo-2", nombre: "Pase 3 veces por semana", precio: 24000, descripcion: "Ideal para arrancar: tres días a elección con rutina de musculación.", destacado: false, orden: 2 },
  { id: "demo-3", nombre: "Promo Estudiante / Efectivo", precio: 26000, descripcion: "Precio especial presentando libreta o abonando en efectivo.", destacado: false, orden: 3 },
];

const DEMO_NOVEDADES = [
  { id: "demo-n1", titulo: "Horarios en feriados", detalle: "Consultá por WhatsApp el horario de atención antes de cada feriado.", created_at: new Date().toISOString() },
  { id: "demo-n2", titulo: "Equipos nuevos en sala", detalle: "Seguimos sumando máquinas y peso libre para tu entrenamiento.", created_at: new Date(Date.now() - 7 * 86400000).toISOString() },
  { id: "demo-n3", titulo: "Seguinos en Instagram", detalle: "Enterate de todo en @thorfit.gym.", created_at: new Date(Date.now() - 14 * 86400000).toISOString() },
];

/* ---------------------------------------------------------------------
   3. UTILIDADES
--------------------------------------------------------------------- */

// Cliente de Supabase (null si no está configurado o la librería no cargó)
let db = null;
(function iniciarSupabase() {
  const configurado =
    SUPABASE_URL && SUPABASE_ANON_KEY &&
    !SUPABASE_URL.startsWith("TU_") && !SUPABASE_ANON_KEY.startsWith("TU_");
  if (!configurado) {
    console.info("[Thor Fit] Supabase sin configurar: se muestran datos de ejemplo.");
    return;
  }
  try {
    db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  } catch (err) {
    console.warn("[Thor Fit] No se pudo iniciar Supabase:", err);
  }
})();

// Evita inyectar HTML desde la base de datos
function esc(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

// Arma el link de WhatsApp con mensaje prearmado
function linkWhatsApp(mensaje) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(mensaje)}`;
}

// 25000 -> "$25.000"
function formatearPrecio(valor) {
  const n = Number(valor);
  if (!Number.isFinite(n)) return "Consultar";
  return "$" + new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(n);
}

// "2026-12-15T..." -> "15 de diciembre de 2026"
function formatearFecha(iso) {
  const fecha = new Date(iso);
  if (isNaN(fecha)) return "";
  return fecha.toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" });
}

/* ---------------------------------------------------------------------
   4. PROMO DESTACADA
--------------------------------------------------------------------- */
async function cargarPromoDestacada() {
  const banner = document.getElementById("promo-banner");
  if (!banner) return;
  const seccion = banner.closest("section");

  let promo = null;
  try {
    if (db) {
      const { data, error } = await db
        .from("novedades")
        .select("id, titulo, detalle")
        .eq("es_promo_principal", true)
        .eq("activa", true)
        .order("created_at", { ascending: false })
        .limit(1);
      if (error) throw error;
      promo = data && data.length ? data[0] : null;
    } else {
      promo = DEMO_PROMO; // modo demo
    }
  } catch (err) {
    console.warn("[Thor Fit] Error cargando la promo:", err);
    promo = DEMO_PROMO;
  }

  // Sin promo: se oculta el banner completo
  if (!promo) {
    if (seccion) seccion.classList.add("hidden");
    return;
  }

  const mensaje = `Hola Thor Fit! Me interesa consultar por la promo: ${promo.titulo}`;
  banner.className = "w-full";
  banner.innerHTML = `
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-md px-5 py-4" style="background:#FFD100;color:#0A0A0A;">
      <div>
        <p class="font-display text-xl md:text-2xl font-bold leading-tight">${esc(promo.titulo)}</p>
        ${promo.detalle ? `<p class="text-sm md:text-base mt-1 font-medium">${esc(promo.detalle)}</p>` : ""}
      </div>
      <a href="${linkWhatsApp(mensaje)}" target="_blank" rel="noopener"
         class="shrink-0 text-center font-display uppercase tracking-wide font-semibold px-5 py-2.5 rounded"
         style="background:#0A0A0A;color:#FFD100;">Consultar por WhatsApp</a>
    </div>`;
  if (seccion) seccion.classList.remove("hidden");
}

/* ---------------------------------------------------------------------
   5. PLANES
--------------------------------------------------------------------- */
function tarjetaPlan(plan) {
  const mensaje = `Hola Thor Fit! Me interesa consultar por el plan: ${plan.nombre}`;
  const destacado = plan.destacado === true;
  return `
    <article class="card relative p-7 flex flex-col" style="${destacado ? "border-color:#FFD100;border-width:2px;" : ""}">
      ${destacado ? `<span class="absolute -top-3 left-6 text-xs font-semibold px-3 py-1 rounded" style="background:#FFD100;color:#0A0A0A;">Más elegido</span>` : ""}
      <h3 class="text-2xl font-semibold text-white">${esc(plan.nombre)}</h3>
      <p class="mt-4 font-display text-5xl font-bold" style="color:#FFD100;">${formatearPrecio(plan.precio)}</p>
      <p class="mt-4 text-steel leading-relaxed flex-1">${esc(plan.descripcion)}</p>
      <a href="${linkWhatsApp(mensaje)}" target="_blank" rel="noopener" class="btn btn-gold mt-6 w-full">Quiero este plan</a>
    </article>`;
}

async function cargarPlanes() {
  const contenedor = document.getElementById("planes-container");
  if (!contenedor) return;

  let planes = [];
  try {
    if (db) {
      const { data, error } = await db
        .from("planes")
        .select("id, nombre, precio, descripcion, destacado, orden")
        .eq("activo", true)
        .order("orden", { ascending: true });
      if (error) throw error;
      planes = data || [];
    } else {
      planes = DEMO_PLANES; // modo demo
    }
  } catch (err) {
    console.warn("[Thor Fit] Error cargando planes:", err);
    planes = DEMO_PLANES;
  }

  if (!planes.length) {
    contenedor.innerHTML = `
      <p class="text-steel sm:col-span-2 lg:col-span-3">Por ahora no hay planes publicados.
        <a class="underline" style="color:#FFD100;" href="${linkWhatsApp("Hola Thor Fit! Quiero consultar por los planes.")}" target="_blank" rel="noopener">Consultanos por WhatsApp</a>.</p>`;
    return;
  }
  contenedor.innerHTML = planes.map(tarjetaPlan).join("");
}

/* ---------------------------------------------------------------------
   6. NOVEDADES
--------------------------------------------------------------------- */
async function cargarNovedades() {
  const contenedor = document.getElementById("novedades-container");
  if (!contenedor) return;

  let novedades = [];
  try {
    if (db) {
      const { data, error } = await db
        .from("novedades")
        .select("id, titulo, detalle, created_at")
        .eq("activa", true)
        .eq("es_promo_principal", false)
        .order("created_at", { ascending: false })
        .limit(3);
      if (error) throw error;
      novedades = data || [];
    } else {
      novedades = DEMO_NOVEDADES; // modo demo
    }
  } catch (err) {
    console.warn("[Thor Fit] Error cargando novedades:", err);
    novedades = DEMO_NOVEDADES;
  }

  if (!novedades.length) {
    contenedor.innerHTML = `<p class="text-steel">Todavía no hay novedades. Seguinos en Instagram para enterarte de todo.</p>`;
    return;
  }

  contenedor.innerHTML = novedades.map((n) => `
    <article class="card p-5">
      <time class="text-sm" style="color:#E5A900;" datetime="${esc(n.created_at)}">${esc(formatearFecha(n.created_at))}</time>
      <h3 class="mt-1 text-xl font-semibold text-white">${esc(n.titulo)}</h3>
      ${n.detalle ? `<p class="mt-2 text-steel leading-relaxed">${esc(n.detalle)}</p>` : ""}
    </article>`).join("");
}

/* ---------------------------------------------------------------------
   7. INICIO
--------------------------------------------------------------------- */
document.addEventListener("DOMContentLoaded", () => {
  // Cada carga es independiente: si una falla, las otras siguen funcionando
  cargarPromoDestacada();
  cargarPlanes();
  cargarNovedades();
});

/* =====================================================================
   SCRIPT SQL PARA SUPABASE
   Pegalo en Supabase > SQL Editor > New query > Run.
   Se puede ejecutar más de una vez sin romper nada.
   =====================================================================

-- ---------- TABLA: planes ----------
create table if not exists public.planes (
  id          bigint generated always as identity primary key,
  nombre      text        not null,
  precio      numeric(12,0) not null check (precio >= 0),
  descripcion text        not null default '',
  destacado   boolean     not null default false,
  activo      boolean     not null default true,
  orden       integer     not null default 0,
  created_at  timestamptz not null default now()
);

-- ---------- TABLA: novedades (incluye la promo principal) ----------
create table if not exists public.novedades (
  id                 bigint generated always as identity primary key,
  titulo             text        not null,
  detalle            text        not null default '',
  es_promo_principal boolean     not null default false,
  activa             boolean     not null default true,
  created_at         timestamptz not null default now()
);

create index if not exists planes_activo_orden_idx   on public.planes (activo, orden);
create index if not exists novedades_activa_fecha_idx on public.novedades (activa, created_at desc);

-- ---------- RLS: lectura pública, escritura solo desde el panel ----------
alter table public.planes    enable row level security;
alter table public.novedades enable row level security;

drop policy if exists "Lectura pública de planes activos" on public.planes;
create policy "Lectura pública de planes activos"
  on public.planes for select
  to anon
  using (activo = true);

drop policy if exists "Lectura pública de novedades activas" on public.novedades;
create policy "Lectura pública de novedades activas"
  on public.novedades for select
  to anon
  using (activa = true);

-- Sin políticas de insert/update/delete para anon: nadie puede modificar
-- los datos desde la web. Cargalos desde el Table Editor de Supabase.

-- ---------- DATOS INICIALES (opcional, editá los precios reales) ----------
insert into public.planes (nombre, precio, descripcion, destacado, orden) values
  ('Pase Libre Mensual',        30000, 'Entrená todos los días que quieras, en el horario que quieras.', true,  1),
  ('Pase 3 veces por semana',   24000, 'Ideal para arrancar: tres días a elección con rutina de musculación.', false, 2),
  ('Promo Estudiante / Efectivo', 26000, 'Precio especial presentando libreta o abonando en efectivo.', false, 3);

insert into public.novedades (titulo, detalle, es_promo_principal) values
  ('Promo de arranque: consultá tu primer pase', 'Pedí tu pase de prueba y conocé el gimnasio sin compromiso.', true),
  ('Horarios en feriados', 'Consultá por WhatsApp el horario de atención antes de cada feriado.', false),
  ('Equipos nuevos en sala', 'Seguimos sumando máquinas y peso libre para tu entrenamiento.', false);

   ===================================================================== */
