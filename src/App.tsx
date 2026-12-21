import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import { Dashboard } from './pages/Dashboard';
import { Foods } from './pages/Foods';
import { MealEditor } from './pages/MealEditor';
import { Meals } from './pages/Meals';
import { Planner } from './pages/Planner';
import { Settings } from './pages/Settings';

export function App() {
  return (
    <HashRouter>
      <div className="shell viz-root">
        <nav className="nav" aria-label="Main">
          <span className="brand">Nutrition</span>
          <NavLink to="/" end>Dashboard</NavLink>
          <NavLink to="/meals">Meals</NavLink>
          <NavLink to="/foods">My foods</NavLink>
          <NavLink to="/planner">Planner</NavLink>
          <NavLink to="/goals">Goals</NavLink>
        </nav>
        <main>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/meals" element={<Meals />} />
            <Route path="/meals/:id" element={<MealEditor />} />
            <Route path="/foods" element={<Foods />} />
            <Route path="/planner" element={<Planner />} />
            <Route path="/goals" element={<Settings />} />
          </Routes>
        </main>
        <footer className="footer muted small">
          Nutrient data:{' '}
          <a href="https://www.foodstandards.gov.au/science-data/food-nutrient-databases/afcd" target="_blank" rel="noreferrer">
            Australian Food Composition Database – Release 3
          </a>
          , Food Standards Australia New Zealand, licensed under{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. Gaps in copper,
          manganese, pantothenic acid and biotin filled from{' '}
          <a href="https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid" target="_blank" rel="noreferrer">
            McCance and Widdowson's CoFID 2021
          </a>
          , Public Health England, under the{' '}
          <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" target="_blank" rel="noreferrer">
            Open Government Licence v3.0
          </a>
          . Branded products from{' '}
          <a href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a>, under the{' '}
          <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">Open Database Licence</a>
          . Targets: NHMRC Nutrient
          Reference Values.
        </footer>
      </div>
    </HashRouter>
  );
}
