import { HoldButton } from "../components/HoldButton";
import { useState } from "react";
import { BUILDINGS, BUILDING_ORDER, FRONTIER_LABS, CAMPUS_CITIES, CAMPUS_SIZES, isHq, MAX_TIER, PLOT_PRICE, RACK_SLOTS, TIERED, tierCost, type CampusSize } from "../../content/buildings";
import { CHIP_GENS, chipGenAt } from "../../content/chips";
import { FARM_BY_KIND, FARM_SITES } from "../../content/farms";
import { TASK_BY_ID, TASKS } from "../../content/tasks";
import { ELITE_BY_ID, TALENT_ON } from "../../content/elites";
import { ROLE_BY_ID } from "../../content/roles";
import { FIELD_NAMES, type Field } from "../../content/algorithms";
import {
  fieldOpen,
  buildingUse,
  buyGpus,
  buyRack,
  chipPrice,
  countAt,
  facility,
  fireMany,
  hireMany,
  maxHire,
  freeSlotsAt,
  gpusAt,
  rolesAt,
  wagesAt,
  whyNotBuyGpus,
  whyNotBuyRack,
  whyNotHireRole,
  build,
  buyLand,
  desks,
  landPrice,
  monthlyCosts,
  outputBreakdown,
  posts,
  pointsPerDay,
  rates,
  chipCount,
  gpuSlots,
  whyNotBuild,
  whyNotBuyLand,
  hqBuilding,
  moveHq,
  nextHq,
  rackCost,
  whyNotMoveHq,
  type GameState,
  roleHireCost,
  roleSalary,
  buyCampus,
  buyFarm,
  campusGrid,
  campusName,
  demolish,
  demolishPreview,
  farmCost,
  farmUpgradeCost,
  sellValue,
  nextFarmKind,
  plotContents,
  upgradeBuilding,
  upgradeFarm,
  whyNotBuyCampus,
  whyNotBuyFarm,
  whyNotDemolish,
  whyNotPlot,
  whyNotUpgradeBuilding,
  whyNotUpgradeFarm,
  hasUnlock,
} from "../../engine/game";
import { Campus } from "../components/Campus";
import { campusPlots, gpuDelivery, labSeed } from "../campusPlots";
import { Executives, Leads } from "../components/Executives";
import { AiModelsCard, type Op } from "../components/AiModelsCard";
import { ComputeCard, DeployWindow, ResearchWindow, TrainWindow } from "./ModelsView";
import { InvestorsWindow } from "./FundingView";
import { GetDataWindow } from "./OperationsView";
import { SideCards } from "../components/SideCards";

type OutputKey = Parameters<typeof outputBreakdown>[1];
/** Every skill, in the order the Skills screen shows them; the Output card lists the ones you can see. */
const OUTPUT_FIELDS: Field[] = ["ml", "alignment", "data", "security", "marketing", "buildings", "frontier", "trust", "market", "covert", "commons", "science"];
import { flops, money } from "../format";
import { PixelIcon, type IconName } from "../pixel/PixelIcon";

// a pixel icon for each job
const TASK_ICONS: Record<string, IconName> = {
  ml: "brain",
  data: "database",
  training: "train",
  alignment: "shield",
  security: "lock",
  pr: "megaphone",
  fundraising: "moneybag",
  law: "gavel",
  recon: "spy",
  recruiting: "hire",
};

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
}

type Thing = { building?: number; farm?: number };

/** "Alignment researchers" → "alignment researchers", but "ML researchers" stays as it is. */
const lowerFirst = (t: string) => (/^[A-Z][A-Z]/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));

export function HqView({ game, update, startCampus = 0 }: Props & { startCampus?: number }) {
  const [campus, setCampus] = useState(startCampus);
  const [selected, setSelected] = useState<number | null>(null); // a plot on this campus
  const [site, setSite] = useState<number | null>(null); // an old off-campus data center, by facility id
  const [buying, setBuying] = useState(false);
  const costs = monthlyCosts(game);
  const here = campus === 0 || game.campuses.some((c) => c.id === campus) ? campus : 0;
  const grid = campusGrid(game, here);

  const { plots, rects } = campusPlots(game, here);
  const truck = gpuDelivery(game);

  const goTo = (c: number, plot: number | null) => (setSite(null), setCampus(c), setSelected(plot));
  const openSite = (id: number) => {
    const f = game.farms.find((x) => x.id === -id);
    if (f && f.campus !== null && f.plot !== null) goTo(f.campus, f.plot);
    else (setSelected(null), setSite(id));
  };
  const realHq = hqBuilding(game).type === "hq";

  return (
    <div className="hq">
      <div className="hq-main">
        <header className="hq-head">
          <div>
            <p className="eyebrow">{campusName(game, here)} · {here === 0 ? "Your campus" : "Satellite campus"}</p>
            <h2>{game.companyName}</h2>
          </div>
          <span className="muted small">
            {here === 0 ? "Headquarters" : `${grid.owned} of ${grid.cols * grid.rows} plots`} · click a
            plot to build, hire and buy GPUs, click off it for the overview
          </span>
        </header>
        {realHq && (
          <nav className="campus-tabs" aria-label="Campuses">
            {[0, ...game.campuses.map((c) => c.id)].map((id) => (
              <button key={id} id={`campus-tab-${id}`} className={`campus-tab${id === here ? " on" : ""}`} onClick={() => goTo(id, null)}>
                {id === 0 ? game.hq.city.split(",")[0] : campusName(game, id).split(",")[0]}
              </button>
            ))}
            <button id="new-campus" className="campus-tab add" onClick={() => setBuying(true)} title={whyNotBuyCampus(game, "lot") ?? "Buy land for another campus"}>
              + New campus
            </button>
          </nav>
        )}
        <div className="campus-frame" onClick={(e) => !(e.target as HTMLElement).closest(".cplot") && (setSelected(null), setSite(null))}>
          <Campus
            key={here}
            cols={grid.cols}
            rows={grid.rows}
            plots={plots}
            rects={rects}
            selected={selected}
            onSelect={(i) => (setSite(null), setSelected(i === selected ? null : i))}
            label={`${campusName(game, here)} campus`}
            seed={labSeed(game) + here * 7919}
            gpuCount={truck.count}
            dropPlot={truck.campus === here ? truck.plot : null}
          />
        </div>
        <Leads game={game} update={update} />
      </div>
      {buying && <BuyCampusWindow game={game} update={update} onClose={() => setBuying(false)} onBought={(id) => (setBuying(false), goTo(id, null))} />}

      <aside className="hq-side">
        {selected === null && site === null ? (
          <Overview game={game} costs={costs} update={update} onOpenSite={openSite} onOpenHq={() => goTo(0, hqBuilding(game).plot)} />
        ) : (
          <>
            <button id="campus-overview" className="link-btn" onClick={() => (setSelected(null), setSite(null))}>
              ← Campus overview
            </button>
            {site !== null ? <SitePanel id={site} game={game} update={update} /> : <Inspector campus={here} plot={selected!} game={game} update={update} onGo={goTo} />}
          </>
        )}
      </aside>
    </div>
  );
}

/** What's picked on the map: one of your campuses, and maybe a plot on it or an old off-campus data center. */
export type CampusPick = { campus: number; plot: number | null; site: number | null };

/**
 * The Campus panels, beside the map: the overview (with leads at the bottom) when a campus or its
 * state is picked, or a plot's inspector when one of its buildings or plots is.
 */
export function CampusPanel({ game, update, pick, onPick, onClose, hqState, buyHere }: Props & { pick: CampusPick; onPick: (pick: CampusPick) => void; onClose: () => void; hqState?: string; buyHere?: { where: string; onBuy: () => void } }) {
  const costs = monthlyCosts(game);
  const here = pick.campus === 0 || game.campuses.some((c) => c.id === pick.campus) ? pick.campus : 0;
  const goTo = (c: number, plot: number | null) => onPick({ campus: c, plot, site: null });
  const openSite = (id: number) => {
    const f = game.farms.find((x) => x.id === -id);
    if (f && f.campus !== null && f.plot !== null) goTo(f.campus, f.plot);
    else onPick({ campus: here, plot: null, site: id });
  };
  const overview = pick.plot === null && pick.site === null;
  // an operation opened from a building takes the building's place, with a way back to it
  const pickKey = JSON.stringify(pick);
  const [op, setOp] = useState<{ at: string; kind: Op } | null>(null);
  const opOpen = !overview && op?.at === pickKey;
  const opFrom = pick.plot !== null ? plotContents(game, here, pick.plot).building : undefined;
  return (
    <aside className="hq-side map-side" aria-label="Campus">
      <header className="map-side-head">
        <div>
          <p className="eyebrow">{here === 0 ? "Your main campus" : "Satellite campus"} · {here === 0 ? "Headquarters" : `${campusGrid(game, here).owned} of ${campusGrid(game, here).cols * campusGrid(game, here).rows} plots`}</p>
          <h2>{here === 0 && hqState ? hqState : campusName(game, here).replace(" (main campus)", "")}</h2>
        </div>
        <button id="map-side-close" className="link-btn" onClick={onClose}>Close</button>
      </header>
      {overview ? (
        <>
          <Overview game={game} costs={costs} update={update} onOpenSite={openSite} onOpenHq={() => goTo(0, hqBuilding(game).plot)} />
          <Leads game={game} update={update} />
          {buyHere && (
            <button id="buy-here" className="secondary-btn map-side-buy" onClick={buyHere.onBuy}>
              Buy another campus in {buyHere.where}
            </button>
          )}
        </>
      ) : opOpen ? (
        <>
          <button id="op-back" className="link-btn" onClick={() => setOp(null)}>
            ← {opFrom ? facility(game, opFrom.id)?.name ?? BUILDINGS[opFrom.type].name : "Back"}
          </button>
          {op!.kind === "train" && <TrainWindow game={game} update={update} onClose={() => setOp(null)} side />}
          {op!.kind === "deploy" && <DeployWindow game={game} update={update} onClose={() => setOp(null)} side />}
          {op!.kind === "research" && <ResearchWindow game={game} update={update} onClose={() => setOp(null)} side />}
          {op!.kind === "invest" && <InvestorsWindow game={game} update={update} onClose={() => setOp(null)} side />}
          {op!.kind === "data" && <GetDataWindow game={game} update={update} onClose={() => setOp(null)} side />}
        </>
      ) : (
        <>
          <button id="campus-overview" className="link-btn" onClick={() => goTo(here, null)}>
            ← Campus overview
          </button>
          {pick.site !== null ? <SitePanel id={pick.site} game={game} update={update} /> : <Inspector campus={here} plot={pick.plot!} game={game} update={update} onGo={goTo} onOp={(kind) => setOp({ at: pickKey, kind })} />}
        </>
      )}
    </aside>
  );
}

/** Land for another campus, in a new city: small, medium or large (`spot`: the plot of land picked on the map). */
export function BuyCampusWindow({ game, update, onClose, onBought, where, why: whyHere }: Props & { onClose: () => void; onBought: (id: number) => void; where?: string; why?: string | null }) {
  const city = where ?? CAMPUS_CITIES[game.campuses.length] ?? "A new campus";
  const nextId = game.campuses.reduce((n, c) => Math.max(n, c.id), 0) + 1;
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="campus-buy-title">
        <header className="modal-head">
          <div>
            <p className="eyebrow">{city ?? "No more cities"}</p>
            <h2 id="campus-buy-title">{where ? `A new campus in ${where}` : "A new campus"}</h2>
          </div>
          <button id="campus-buy-close" className="link-btn" onClick={onClose}>Close</button>
        </header>
        <p className="muted small">
          You can buy land in another state whenever you like, as long as the state has room. A campus there has room for {CAMPUS_SIZES.lot.cols}×{CAMPUS_SIZES.lot.rows} plots: you buy
          the first now and more whenever you need them, {money(PLOT_PRICE)} each. Build anything there except a second headquarters{TALENT_ON ? "; talent still sits at headquarters" : ""}.
        </p>
        <ul className="build-options">
          {(["lot"] as CampusSize[]).map((size) => {
            const def = CAMPUS_SIZES[size];
            const why = whyHere ?? whyNotBuyCampus(game, size);
            return (
              <li key={size}>
                <button id={`buy-campus-${size}`} className="build-option" disabled={!!why} title={why ?? undefined} onClick={() => (update((g) => buyCampus(g, size, where)), onBought(nextId))}>
                  <span>Buy the first plot</span>
                  <span className="muted small">room for {def.cols * def.rows} plots · {money(def.cost)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {(whyHere ?? whyNotBuyCampus(game, "lot")) && <span className="why small">{whyHere ?? whyNotBuyCampus(game, "lot")}</span>}
      </section>
    </div>
  );
}

/** A building's tier at the top of its card, with the upgrade beside it (the reason it can't, on hover). */
function TierLine({ b, title, game, update }: { b: GameState["buildings"][number]; title: string; game: GameState; update: Props["update"] }) {
  const next = b.tier + 1;
  const why = whyNotUpgradeBuilding(game, b.id);
  return (
    <div className="tier-line">
      <p className="eyebrow">{title} · Tier {b.tier}/{MAX_TIER}</p>
      {b.upgradeDays > 0 ? (
        <span className="small warn" title="It keeps working meanwhile.">Upgrading: {b.upgradeDays} days left</span>
      ) : next <= MAX_TIER ? (
        <button
          id="upgrade-place"
          className="hq-btn small-btn"
          aria-disabled={!!why}
          title={why ?? `Tier ${next} adds desks, security posts${BUILDINGS[b.type].maxRacks > 0 || b.type === "hq" ? " and server racks" : ""}.`}
          onClick={() => !why && update((g) => upgradeBuilding(g, b.id))}
        >
          Upgrade · {money(tierCost(b.type, next))}
        </button>
      ) : null}
    </div>
  );
}

/** Sell a building or data center, or upgrade a data center. */
function PlaceActions({ what, game, update, onGo }: { what: Thing; game: GameState; update: Props["update"]; onGo: (campus: number, plot: number | null) => void }) {
  const [confirm, setConfirm] = useState(false);
  const b = game.buildings.find((x) => x.id === what.building);
  const f = game.farms.find((x) => x.id === what.farm);
  if (!b && !f) return null;
  if (b && isHq(b.type)) return null; // HQ can't be sold, and its upgrade sits by its tier
  const hq = !!b && isHq(b.type);
  const upWhy = b ? whyNotUpgradeBuilding(game, b.id) : whyNotUpgradeFarm(game, f!.id);
  const nextKind = f ? nextFarmKind(f.kind) : null;
  const upgrading = b ? b.upgradeDays > 0 : !!f?.upgrade;
  const preview = confirm ? demolishPreview(game, what) : null;
  const tearWhy = whyNotDemolish(game, what);
  const value = sellValue(game, what);
  const name = b ? facility(game, b.id)?.name ?? BUILDINGS[b.type].name : FARM_BY_KIND[f!.kind].name;
  return (
    <div className="place-actions">
      {f && (
        <>
          <h4 className="sub-head">Upgrade</h4>
          {upgrading ? (
            <p className="small warn">Becoming a {FARM_BY_KIND[f.upgrade!.kind].name.toLowerCase()}: {f.upgrade!.daysLeft} days left. It keeps working meanwhile.</p>
          ) : nextKind ? (
            <>
              <p className="muted small">
                {`Grow it into a ${FARM_BY_KIND[nextKind].name.toLowerCase()}: ${FARM_BY_KIND[nextKind].racks.toLocaleString()} racks, ${FARM_BY_KIND[nextKind].desks} desks, ${FARM_BY_KIND[nextKind].posts} security posts.`}
              </p>
              <button id="upgrade-place" className="hq-btn" disabled={!!upWhy} title={upWhy ?? undefined} onClick={() => update((g) => upgradeFarm(g, f.id))}>
                Upgrade to {FARM_BY_KIND[nextKind].name} · {money(farmUpgradeCost(f.kind))}
              </button>
              {upWhy && <span className="why small">{upWhy}</span>}
            </>
          ) : (
            <p className="muted small">As big as data centers get.</p>
          )}
        </>
      )}
      {!hq && (
        <>
          <h4 className="sub-head">Sell</h4>
          <button id="demolish-place" className="hq-btn ghost small-btn danger" disabled={!!tearWhy} title={tearWhy ?? "Get back half of what you paid for it"} onClick={() => setConfirm(true)}>
            Sell · {money(value.place)}
          </button>
          {tearWhy && <span className="why small">{tearWhy}</span>}
        </>
      )}
      {preview && (
        <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && setConfirm(false)}>
          <section className="modal hire-popup" role="dialog" aria-modal="true" aria-labelledby="demolish-title">
            <p className="eyebrow">Sell</p>
            <h2 id="demolish-title">{name}</h2>
            {preview.fired.length ? (
              <p className="warn">
                There {preview.fired.reduce((n, x) => n + x.n, 0) === 1 ? "is no desk" : "are no desks"} for{" "}
                {preview.fired.map((x, i) => `${i ? (i === preview.fired.length - 1 ? " and " : ", ") : ""}${x.n} ${lowerFirst(x.n === 1 ? x.role.name : x.role.plural)}`).join("")}{" "}
                anywhere else. They will be fired. Are you sure you want to go ahead?
              </p>
            ) : (
              <p>Everyone who works here will move to free desks in your other buildings. Are you sure?</p>
            )}
            <p className="small">
              You get back half of what you paid: {money(value.place)}.
              {preview.gpusStuck > 0 && ` Its ${preview.gpusStuck.toLocaleString("en-US")} GPUs have no other racks to go to, so they are sold too (oldest first) for ${money(value.gpus)}.`}
            </p>
            <div className="modal-actions">
              <button className="link-btn" onClick={() => setConfirm(false)}>Cancel</button>
              <button id="demolish-confirm" className="primary-btn danger" onClick={() => (update((g) => demolish(g, what)), setConfirm(false), onGo(b ? b.campus : f!.campus ?? 0, null))}>
                Sell for {money(value.total)}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

/** Details and actions for the selected plot. */
function Inspector({ campus, plot, game, update, onGo, onOp }: { campus: number; plot: number; game: GameState; update: Props["update"]; onGo: (campus: number, plot: number | null) => void; onOp?: (op: Op) => void }) {
  const { building: b, farm } = plotContents(game, campus, plot);
  const title = `Plot ${plot + 1}`;
  const owned = campusGrid(game, campus).owned;

  if (b) {
    const def = BUILDINGS[b.type];
    if (b.daysLeft > 0) {
      const progress = 1 - b.daysLeft / def.buildDays;
      return (
        <section className="side-card inspector">
          <p className="eyebrow">{title} · Under construction</p>
          <h3>{def.name}</h3>
          <div className="progress" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
            <div style={{ width: `${progress * 100}%` }} />
          </div>
          <p className="muted small">{b.daysLeft} days until it opens.</p>
          <PlaceActions what={{ building: b.id }} game={game} update={update} onGo={onGo} />
        </section>
      );
    }
    return (
      <section className="side-card inspector">
        {TIERED.includes(b.type) ? <TierLine b={b} title={title} game={game} update={update} /> : <p className="eyebrow">{title}</p>}
        <h3>{facility(game, b.id)?.name ?? def.name}</h3>
        {b.type !== "hq" && <p className="muted small">{def.description}</p>}
        {(b.type === "hq" || def.roles.includes("research")) && (
          <>
            <h4 className="sub-head hq-ops-head">Operations</h4>
            <AiModelsCard game={game} update={update} embedded ops={b.type === "hq" ? undefined : ["research"]} onOp={onOp} />
          </>
        )}
        <FacilityBody id={b.id} game={game} update={update} />
        <PlaceActions what={{ building: b.id }} game={game} update={update} onGo={onGo} />
      </section>
    );
  }

  if (farm) return <SitePanel id={-farm.id} game={game} update={update} onGo={onGo} eyebrow={title} />;

  if (plot < owned) {
    const small = FARM_BY_KIND.small;
    const farmWhy = whyNotBuyFarm(game, campus, plot);
    return (
      <section className="side-card inspector">
        <p className="eyebrow">{title} · Empty</p>
        <h3>Build here</h3>
        {hqBuilding(game).type !== "hq" && <p className="why small">Move into a real headquarters before you build a campus.</p>}
        <ul className="build-options">
          {BUILDING_ORDER.filter((type) => !FRONTIER_LABS.includes(type) || hasUnlock(game, `build:${type}`)).map((type) => {
            const def = BUILDINGS[type];
            const why = whyNotBuild(game, type, plot, campus);
            return (
              <li key={type}>
                <button id={`build-${type}`} className="build-option" disabled={!!why} title={why ?? def.description} onClick={() => update((g) => build(g, type, plot, campus))}>
                  <span>{def.name}</span>
                  <span className="muted small">
                    {money(def.cost)} · {def.buildDays} days · {def.desks} desks for {def.roles === "any" ? "anyone" : def.roles.map((t) => TASK_BY_ID[t].name.toLowerCase()).join(" and ")} · {def.posts} security posts{def.effect ? ` · ${def.effect.toLowerCase()}` : ""}
                  </span>
                </button>
              </li>
            );
          })}
          <li>
            <button id="build-farm" className="build-option" disabled={!!farmWhy} title={farmWhy ?? small.description} onClick={() => update((g) => buyFarm(g, campus, plot))}>
              <span>{small.name}</span>
              <span className="muted small">
                {money(farmCost(game, "small"))} · {small.days} days · {small.racks} server racks ({(small.racks * RACK_SLOTS).toLocaleString()} GPUs) · {small.desks} desks for data engineers · {small.posts} security posts
                {farmWhy ? ` · ${farmWhy}` : " · upgrade it to bigger sizes later"}
              </span>
            </button>
          </li>
        </ul>
      </section>
    );
  }

  if (campus !== 0 && plot === owned && owned < campusGrid(game, campus).cols * campusGrid(game, campus).rows) {
    const why = whyNotBuyLand(game, campus);
    return (
      <section className="side-card inspector">
        <p className="eyebrow">{title} · For sale</p>
        <h3>Buy this plot</h3>
        <p className="muted small">One more plot on this campus, for one more building.</p>
        <button id="buy-land" className="hq-btn" disabled={!!why} title={why ?? undefined} onClick={() => update((g) => buyLand(g, campus))}>
          Buy the plot · {money(landPrice(game))}
        </button>
        {why && <span className="why small">{why}</span>}
      </section>
    );
  }

  return (
    <section className="side-card inspector">
      <p className="eyebrow">{title}</p>
      <h3>Not for sale yet</h3>
      <p className="muted small">Buy the plots next to your campus first.</p>
    </section>
  );
}

/** Hire or let go several people of one role at once. */
function HireFirePopup({ facilityId, roleId, game, update, onClose }: { facilityId: number; roleId: string; game: GameState; update: Props["update"]; onClose: () => void }) {
  const role = ROLE_BY_ID[roleId];
  const [n, setN] = useState(1);
  const have = countAt(game, facilityId, roleId);
  const canHire = maxHire(game, facilityId, roleId);
  const hireWhy = n > canHire ? whyNotHireRole(game, facilityId, roleId) ?? (n > 1 ? `Room and cash for ${canHire} more.` : null) : null;
  const fireWhy = n > have ? (have === 0 ? "Nobody to let go." : `Only ${have} here.`) : null;
  // Max is for hiring: as many as there's room and cash for (maxHire). Only with nobody to hire does it fall back to everyone here.
  const maxN = canHire > 0 ? canHire : Math.max(have, 1);
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal hire-popup" role="dialog" aria-modal="true" aria-labelledby="hire-title">
        <p className="eyebrow">{facility(game, facilityId)?.name}</p>
        <h2 id="hire-title">{role.plural}</h2>
        <dl className="rate-list">
          <div><dt>Working here</dt><dd>{have}</dd></div>
          <div><dt>Sign-on cost for {n}</dt><dd>{money(n * roleHireCost(game, role))} <span className="muted small">({money(roleHireCost(game, role))} each)</span></dd></div>
          <div><dt>Wages for {n}</dt><dd>{money(n * roleSalary(game, role))}/mo <span className="muted small">({money(roleSalary(game, role))} each)</span></dd></div>
          <div><dt>Room for</dt><dd>{canHire} more</dd></div>
        </dl>
        <div className="stepper hire-count">
          <span className="small">How many</span>
          <button className="step-btn step-word" aria-label="Fewest" disabled={n <= 1} onClick={() => setN(1)}>1</button>
          <HoldButton id="hf-less" aria-label="Fewer" disabled={n <= 1} onStep={() => setN((x) => Math.max(1, x - 1))}>−</HoldButton>
          <span className="mono step-n">{n}</span>
          <HoldButton id="hf-more" aria-label="More" disabled={n >= Math.max(canHire, have, 1)} onStep={() => setN((x) => Math.min(Math.max(canHire, have, 1), x + 1))}>+</HoldButton>
          <button className="step-btn step-word" aria-label="Most you can hire" title="As many as you have room and cash for" disabled={n === maxN} onClick={() => setN(maxN)}>Max</button>
        </div>
        {hireWhy && <span className="why small">{hireWhy}</span>}
        <div className="modal-actions">
          <button className="link-btn" onClick={onClose}>Cancel</button>
          <button id="hf-fire" className="secondary-btn" disabled={!!fireWhy} title={fireWhy ?? undefined} onClick={() => (update((g) => fireMany(g, facilityId, roleId, n)), onClose())}>
            Fire {n}
          </button>
          <button id="hf-hire" className="primary-btn" disabled={!!hireWhy || canHire === 0} onClick={() => (update((g) => hireMany(g, facilityId, roleId, n)), onClose())}>
            Hire {n} · {money(n * roleHireCost(game, role))}
          </button>
        </div>
      </section>
    </div>
  );
}

/** A data center: on a campus plot, or (in old games) somewhere else. */
function SitePanel({ id, game, update, onGo, eyebrow }: { id: number; game: GameState; update: Props["update"]; onGo?: (campus: number, plot: number | null) => void; eyebrow?: string }) {
  const farm = game.farms.find((f) => f.id === -id);
  if (!farm) return null;
  const def = FARM_BY_KIND[farm.kind];
  return (
    <section className="side-card inspector">
      <p className="eyebrow">{eyebrow ?? (farm.site !== null ? FARM_SITES[farm.site].city : "Data center")}</p>
      <h3>{def.name}</h3>
      <p className="muted small">{def.description}</p>
      {farm.daysLeft > 0 ? (
        <p className="muted small">{farm.daysLeft} days until it opens.</p>
      ) : (
        <FacilityBody id={id} game={game} update={update} />
      )}
      {onGo && <PlaceActions what={{ farm: farm.id }} game={game} update={update} onGo={onGo} />}
    </section>
  );
}

/** What's in one place, who works there, hiring and letting go, and its racks and GPUs. */
function FacilityBody({ id, game, update }: { id: number; game: GameState; update: Props["update"] }) {
  const [pick, setPick] = useState<string | null>(null);
  const f = facility(game, id);
  if (!f) return null;
  const use = buildingUse(game.staff, id);
  const roles = rolesAt(f);
  const slots = f.racks * RACK_SLOTS;
  const here = gpusAt(game)[id] ?? 0;
  const room = freeSlotsAt(game, id);
  const chip = CHIP_GENS[chipGenAt(game.date)];
  const rackWhy = id > 0 ? whyNotBuyRack(game, id) : null;
  const few = game.cash < 8 * chipPrice(game) ? [1, 2, 4] : []; // when money is tight, buy them a few at a time
  const buys = [...new Set([...few, 8, RACK_SLOTS, room].filter((n) => n > 0 && n <= room))].sort((x, y) => x - y);
  const atHq = hqBuilding(game).id === id;
  const next = atHq ? nextHq(game) : null;
  const moveWhy = whyNotMoveHq(game);
  return (
    <>
      {next && (
        <div className="move-hq">
          <h4 className="sub-head">Move somewhere bigger</h4>
          <p className="small">
            <strong>{BUILDINGS[next].name}</strong> · {money(BUILDINGS[next].cost)} to move in
            {BUILDINGS[next].upkeep ? ` · ${money(BUILDINGS[next].upkeep)}/mo rent` : " · no rent"}
          </p>
          <p className="muted small">
            {BUILDINGS[next].description} Room for {BUILDINGS[next].maxRacks} server {BUILDINGS[next].maxRacks === 1 ? "rack" : "racks"}
            {next === "hq" ? ", and you can buy land and build a campus around it" : ""}. Your racks and GPUs come with you.
          </p>
          <button id="move-hq" className="hq-btn" disabled={!!moveWhy} onClick={() => update(moveHq)}>
            Move in · {money(BUILDINGS[next].cost)}
          </button>
          {moveWhy && <span className="why small">{moveWhy}</span>}
        </div>
      )}
      {atHq && TALENT_ON && <Executives game={game} update={update} />}
      {atHq && roles.length === 0 ? null : (
        <>
          <dl className="rate-list">
            <div><dt>Desks in use</dt><dd>{use.desks} / {f.desks}</dd></div>
            <div><dt>Security posts in use</dt><dd>{use.posts} / {f.posts}</dd></div>
          </dl>
          <h4 className="sub-head">Who works here</h4>
          <ul className="role-rows">
            {roles.map((r) => (
              <li key={r.id}>
                <span>
                  {r.plural}
                  <br />
                  <span className="muted small">{money(roleHireCost(game, r))} to hire · {money(roleSalary(game, r))}/mo</span>
                </span>
                <span className="mono">{countAt(game, id, r.id)}</span>
                <button id={`hirefire-${r.id}`} className="hq-btn ghost small-btn" onClick={() => setPick(r.id)}>Hire/fire</button>
              </li>
            ))}
          </ul>
          <dl className="rate-list">
            <div className="total"><dt>Upkeep (wages)</dt><dd>{money(wagesAt(game, id))}/mo</dd></div>
          </dl>
        </>
      )}
      {pick && <HireFirePopup facilityId={id} roleId={pick} game={game} update={update} onClose={() => setPick(null)} />}

      {(f.maxRacks > 0 || f.racks > 0) && (
        <>
          <h4 className="sub-head">Server racks and GPUs</h4>
          <dl className="rate-list">
            <div><dt>Server racks</dt><dd>{f.racks}{id > 0 ? ` / ${f.maxRacks}` : ""}</dd></div>
            <div><dt>GPUs here</dt><dd>{here.toLocaleString("en-US")} / {slots.toLocaleString("en-US")}</dd></div>
          </dl>
          {id > 0 && f.racks < f.maxRacks && (
            <button id="buy-rack" className="hq-btn ghost small-btn" disabled={!!rackWhy} title={rackWhy ?? `Room for ${RACK_SLOTS} more GPUs`} onClick={() => update((g) => buyRack(g, id))}>
              Buy a server rack · {money(rackCost(game, id))}
            </button>
          )}
          {f.racks > 0 && (
            <>
              <p className="small">
                <strong>{chip.name}</strong> · {money(chipPrice(game))} each
                <span className="muted"> · {Math.floor(game.chipsLeft).toLocaleString()} left on the market</span>
              </p>
              <div className="btn-row">
                {buys.map((n) => {
                  const w = whyNotBuyGpus(game, n, id);
                  return (
                    <button key={n} id={n === room ? "buy-gpus-fill" : `buy-gpus-${n}`} className="hq-btn ghost small-btn" disabled={!!w} title={w ?? undefined} onClick={() => update((g) => buyGpus(g, n, id))}>
                      {n === room ? "Fill: " : "+"}{n.toLocaleString()} {n === 1 ? "GPU" : "GPUs"} · {money(n * chipPrice(game))}
                    </button>
                  );
                })}
                {room === 0 && <span className="muted small">Its racks are full.</span>}
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}

/** The whole campus at a glance: people, desks, compute, research and costs, in cards you can fold and reorder. */
function Overview({ game, costs, update, onOpenSite, onOpenHq }: { game: GameState; costs: ReturnType<typeof monthlyCosts>; update: Props["update"]; onOpenSite: (id: number) => void; onOpenHq: () => void }) {
  const pts = pointsPerDay(game);
  const byTask = TASKS.map((t) => ({ t, n: game.staff.filter((p) => p.task === t.id).length + game.elites.filter((id) => game.eliteTask[id] === t.id).length })).filter((x) => x.n > 0);
  const idle = game.staff.filter((p) => p.task === null).length;
  const fmt = (n: number) => (n < 10 ? n.toFixed(2) : Math.round(n).toLocaleString("en-US"));
  const [info, setInfo] = useState<OutputKey | null>(null);
  const row = (key: OutputKey, label: string, value: string, unit: (n: number) => string) => {
    const open = info === key;
    const b = open ? outputBreakdown(game, key) : null;
    return (
      <div key={key} className={`output-row${open ? " is-open" : ""}`}>
        <dt>
          {label}
          <button id={`output-info-${key}`} className="info-btn" aria-expanded={open} aria-label={`What adds up to ${label.toLowerCase()}`} onClick={() => setInfo(open ? null : key)}>
            i
          </button>
        </dt>
        <dd>{value}</dd>
        {b && (
          <ul className="output-parts">
            {b.parts.length ? (
              b.parts.map((p, i) => (
                <li key={i}>
                  <span>{p.label}</span>
                  <span className="mono">{unit(p.value)}</span>
                </li>
              ))
            ) : (
              <li className="muted">Nothing yet.</li>
            )}
            {b.note && <li className="muted small">{b.note}</li>}
          </ul>
        )}
      </div>
    );
  };
  const perDay = (n: number) => `${fmt(n)} pts/day`;
  const count = (n: number) => n.toLocaleString("en-US");
  return (
    <SideCards
      storageKey="ss-campus-cards"
      cards={[
        {
          id: "campus-stats",
          title: "Campus overview",
          body: (
            <>
              <dl className="rate-list">
                <div><dt><PixelIcon name="people" size={16} /> Employees</dt><dd>{game.staff.length}</dd></div>
                {TALENT_ON && <div><dt><PixelIcon name="talent" size={16} /> Talent</dt><dd>{game.elites.length}</dd></div>}
                <div><dt><PixelIcon name="document" size={16} /> Desks in use</dt><dd>{game.staff.filter((p) => p.task !== "security").length + game.elites.length} / {desks(game)}</dd></div>
                <div><dt><PixelIcon name="lock" size={16} /> Security posts in use</dt><dd>{game.staff.filter((p) => p.task === "security").length} / {posts(game)}</dd></div>
                <div><dt><PixelIcon name="crane" size={16} /> Buildings</dt><dd>{game.buildings.filter((b) => b.daysLeft === 0).length}{game.buildings.some((b) => b.daysLeft > 0) ? ` (+${game.buildings.filter((b) => b.daysLeft > 0).length} going up)` : ""}</dd></div>
              </dl>
              <h4 className="sub-head">Who does what</h4>
              <dl className="rate-list">
                {byTask.map(({ t, n }) => (
                  <div key={t.id}><dt><PixelIcon name={TASK_ICONS[t.id] ?? "person"} size={16} /> {t.name}</dt><dd>{n}</dd></div>
                ))}
                {idle > 0 && <div><dt>Idle</dt><dd>{idle}</dd></div>}
              </dl>
              <p className="muted small">Click a building to hire people, buy server racks and fill them with GPUs.</p>
              {TALENT_ON && (
                <button id="open-hq" className="link-btn" onClick={onOpenHq}>
                  Talent at Headquarters →
                </button>
              )}
            </>
          ),
        },
        { id: "compute-card", title: "Compute and power", body: <ComputeCard game={game} update={update} onOpen={onOpenSite} /> },
        {
          id: "output-card",
          title: "Output",
          body: (
            <dl className="rate-list">
              {OUTPUT_FIELDS.filter((f) => fieldOpen(game, f)).map((f) => row(f, FIELD_NAMES[f], perDay(pts[f]), perDay))}
              {row("compute", "Compute", `${flops(game.gpus)} (${count(chipCount(game))} GPUs)`, flops)}
              {row("slots", "GPU slots", `${count(chipCount(game))} / ${count(gpuSlots(game))}`, (n) => `${count(n)} slots`)}
            </dl>
          ),
        },
        {
          id: "costs-card",
          title: "Monthly costs",
          body: (
            <dl className="rate-list">
              <div><dt>Staff salaries</dt><dd>{money(costs.salaries)}</dd></div>
              {TALENT_ON && <div><dt>Talent salaries</dt><dd>{money(costs.elites)}</dd></div>}
              {costs.research > 0 && <div><dt>Power for your model doing research</dt><dd>{money(costs.research)}</dd></div>}
              {costs.marketing > 0 && <div><dt>Campaigns</dt><dd>{money(costs.marketing)}</dd></div>}
              {costs.overhead > 0 && <div><dt>Rent, legal, other</dt><dd>{money(costs.overhead)}</dd></div>}
              {costs.discount > 0 && <div><dt>Savings from perks</dt><dd>−{money(costs.discount)}</dd></div>}
              <div className="total"><dt>Total</dt><dd>{money(costs.total)}</dd></div>
            </dl>
          ),
        },
      ]}
    />
  );
}
