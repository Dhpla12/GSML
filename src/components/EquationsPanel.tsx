export function EquationsPanel() {
  return (
    <section className="panel equations">
      <div className="panel-heading">
        <h2>Live Equations</h2>
        <span>SI units</span>
      </div>
      <div className="equation-grid">
        <div>
          <strong>Newtonian gravity</strong>
          <code>F = G m1 m2 / r^2</code>
          <p>Pairwise acceleration is summed for every active body, with spacecraft treated as a propagated test mass unless spacecraft gravity is enabled.</p>
        </div>
        <div>
          <strong>Vis-viva</strong>
          <code>v^2 = mu (2/r - 1/a)</code>
          <p>Used for circular orbit, insertion orbit, and escape/capture reference calculations.</p>
        </div>
        <div>
          <strong>Escape speed</strong>
          <code>v_esc = sqrt(2 mu / r)</code>
          <p>Escape mode compares circular speed with hyperbolic injection speed at the burn radius.</p>
        </div>
        <div>
          <strong>Rocket equation</strong>
          <code>Delta v = Isp g0 ln(m0 / mf)</code>
          <p>Finite burns consume propellant every integration step; impulsive burns update velocity at the scheduled event.</p>
        </div>
        <div>
          <strong>Specific orbital energy</strong>
          <code>epsilon = v^2/2 - sum(mu_i/r_i)</code>
          <p>Energy history is plotted in the inertial frame and used for transfer efficiency diagnostics.</p>
        </div>
        <div>
          <strong>Flyby turning</strong>
          <code>delta = 2 asin(1/e)</code>
          <p>Hyperbolic eccentricity is computed from periapsis radius and incoming excess speed for B-plane estimates.</p>
        </div>
      </div>
    </section>
  );
}
