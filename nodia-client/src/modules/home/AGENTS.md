# AGENTS - Home Module

Contexto operativo para agentes IA que trabajen dentro de `src/modules/home`.

## Objetivo del modulo

Este modulo contiene la experiencia principal de inicio (`/`) para visitantes en modo demo y usuarios autenticados.

## Archivos clave

- `src/modules/home/pages/Home/Home.tsx`
- `src/modules/home/pages/Home/DemoHome.tsx`
- `src/modules/home/pages/Home/HomeView.tsx`
- `src/modules/home/pages/Home/styles.ts`
- `src/routes/HomeRoute.tsx`

## Reglas del modulo

1. Esta pantalla usa `Guard`, que permite modo demo sin sesión. Los destinos funcionales privados usan `GuardStrict` con la ruta canónica del recurso, independiente del grupo del menú, y requieren sesión validada más el módulo asignado. Ver ADR-092 y `docs/mvp/14-authentication.md` desde la raíz del repositorio.
2. Todo texto visible debe usar `t("home:key")` o `t("translate:key")`.
3. Si agregas nuevas claves, mapear en:
   - `src/translate/es/home.json`
   - `src/translate/en/home.json`
   - `src/translate/es/translate.json`
   - `src/translate/en/translate.json`
4. El selector de idioma debe seguir usando `i18n.changeLanguage(...)`.
5. Si incorporas datos remotos, preferir React Query + `mainInstance`.
6. Mantener accesibilidad minima en elementos interactivos (labels, alt, contraste, focus).
7. Mantener entradas lazy independientes para demo y sesión tras el guard. Compartir la presentación en `HomeView`. El catálogo autenticado deriva los módulos de la misma consulta que controla carga, error y revalidación.

## Skill obligatoria para componentes

- Skill: `create-component`
- Ruta: `skills/create-component/SKILL.md` (relativa a la base del proyecto)

Si se crea o modifica un componente en este modulo, se deben seguir los lineamientos de esa skill.
