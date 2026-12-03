(function () {
  var AJAX_URL = "https://formsubmit.co/ajax/samuelchristopher.eng@gmail.com";
  var TOTAL_STEPS = 6;
  var form = document.getElementById("assessment-form");
  var results = document.getElementById("assessment-results");
  var live = document.getElementById("assess-live");
  var bar = document.getElementById("assess-bar");
  var errorBox = document.getElementById("assess-error");
  if (!form || !results) return;

  var current = 1;
  var notified = false;
  var lastAnswers = null;
  var lastPathways = null;

  var ORG_LABELS = {
    nonprofit: "Nonprofit",
    church: "Church / faith-based organization",
    hoa: "HOA",
    municipality: "Municipality, special district, or local government",
    private_owner: "Private property owner",
    small_business: "Small business",
    community: "Community organization",
    tribal: "Tribal entity",
    other: "Other"
  };

  var PURPOSE_LABELS = {
    community_facility: "Community development / facility",
    infrastructure: "Infrastructure",
    drainage: "Drainage",
    stormwater: "Stormwater",
    building: "Building improvements / renovation",
    accessibility: "Accessibility (ADA)",
    site: "Site improvements",
    recreation: "Recreation / parks / trails",
    historic: "Historic preservation",
    housing: "Housing",
    other: "Other"
  };

  var BUDGET_LABELS = {
    under_50k: "Under $50,000",
    "50_150k": "$50,000–$150,000",
    "150_500k": "$150,000–$500,000",
    "500k_1m": "$500,000–$1 million",
    "1_5m": "$1–5 million",
    over_5m: "$5 million or more",
    not_sure: "Not sure yet"
  };

  var STAGE_LABELS = {
    conceptual: "Conceptual idea",
    planning: "Planning / in development",
    planned: "Already planned / designed",
    ready: "Ready to build"
  };

  var MATCH_LABELS = {
    yes: "Yes, matching funds are available",
    some: "Some matching funds are available",
    no: "No matching funds right now",
    not_sure: "Not sure yet"
  };

  var BUDGET_READY_LABELS = {
    yes: "Yes, there is an established budget",
    developing: "A budget is in development",
    no: "No established budget yet",
    not_sure: "Not sure yet"
  };

  var RESOURCE_LABELS = {
    fundraising: "Fundraising or donations",
    reserves: "Reserves or savings",
    loans: "Capacity to take on a loan",
    other_funding: "Other committed funding",
    none: "None of these / not sure"
  };

  var RURAL_LABELS = {
    yes: "Yes — about 20,000 people or fewer",
    no: "No — more than about 20,000 people",
    not_sure: "Not sure"
  };

  var HISTORIC_LABELS = {
    listed: "Yes — listed or officially determined eligible",
    maybe: "In process, or I believe it may be eligible",
    no: "No",
    not_sure: "Not sure"
  };

  var PROPERTY_LABELS = {
    residential: "Residential",
    commercial_occupied: "Commercial, owner-occupied",
    commercial_leased: "Commercial, leased or investment",
    not_sure: "Not sure"
  };

  var YES_NO_LABELS = { yes: "Yes", no: "No", not_sure: "Not sure" };
  var SITE_LABELS = { own: "Own", lease: "Lease", not_sure: "Not sure" };
  var C3_LABELS = { c3: "501(c)(3)", fiscal: "Fiscal sponsor", neither: "Neither", not_sure: "Not sure" };
  var USDA_MAP_URL = "https://eligibility.sc.egov.usda.gov/eligibility/welcomeAction.do";

  // Optional questions apply only to some organization types.
  function asksSponsor(org) { return org !== "municipality"; }
  function asksC3(org) { return org === "nonprofit" || org === "church" || org === "community" || org === "other"; }

  var METRO_COUNTIES = {
    "Adams": 1, "Arapahoe": 1, "Boulder": 1, "Broomfield": 1,
    "Denver": 1, "Douglas": 1, "Jefferson": 1
  };

  var METRO_CITIES = {
    "denver": 1, "aurora": 1, "lakewood": 1, "arvada": 1, "westminster": 1,
    "thornton": 1, "centennial": 1, "boulder": 1, "broomfield": 1,
    "commerce city": 1, "englewood": 1, "greenwood village": 1, "littleton": 1,
    "parker": 1, "castle rock": 1, "wheat ridge": 1, "golden": 1,
    "northglenn": 1, "federal heights": 1, "lone tree": 1, "sheridan": 1,
    "glendale": 1, "cherry hills village": 1, "superior": 1, "louisville": 1,
    "lafayette": 1, "erie": 1, "brighton": 1, "highlands ranch": 1,
    "westminster": 1, "edgewater": 1, "wheat ridge": 1
  };

  function $(sel, root) {
    return (root || document).querySelector(sel);
  }

  function $all(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  function checkedValues(name) {
    return $all("input[name='" + name + "']:checked", form).map(function (el) {
      return el.value;
    });
  }

  function radioValue(name) {
    var el = form.querySelector("input[name='" + name + "']:checked");
    return el ? el.value : "";
  }

  function fieldValue(id) {
    var el = document.getElementById(id);
    return el ? String(el.value || "").trim() : "";
  }

  function hasPurpose(answers, key) {
    return answers.purposes.indexOf(key) !== -1;
  }

  function isGov(org) {
    return org === "municipality";
  }

  function isCharitable(org) {
    return org === "nonprofit" || org === "church" || org === "community";
  }

  function isForProfit(org) {
    return org === "small_business" || org === "private_owner";
  }

  function orgPhrase(org) {
    var phrases = {
      nonprofit: "a nonprofit",
      church: "a church or faith-based organization",
      hoa: "an HOA",
      municipality: "a municipality, special district, or local government",
      private_owner: "a private property owner",
      small_business: "a small business",
      community: "a community organization",
      tribal: "a tribal entity",
      other: "an organization you described as “Other”"
    };
    return phrases[org] || "this organization type";
  }

  function isCO(answers) {
    return answers.state === "Colorado";
  }

  function likelyMetro(answers) {
    if (!isCO(answers)) return false;
    if (answers.county && METRO_COUNTIES[answers.county]) return true;
    var city = (answers.city || "").toLowerCase().replace(/[.]/g, "").trim();
    return !!METRO_CITIES[city];
  }

  // ---------------------------------------------------------------------------
  // Named Front Range programs (checked against official agency, county, and
  // city pages in December 2026). Each entry says who can apply in one line and
  // links to the official page. Fit is only a starting point: "none" is used
  // only when the program's own rules clearly exclude the applicant type or
  // location; anything uncertain stays "possible".
  // ---------------------------------------------------------------------------
  var ALL_ORGS = ["nonprofit", "church", "hoa", "municipality", "private_owner", "small_business", "community", "tribal", "other"];
  var WATER = ["drainage", "stormwater"];
  var FACILITY = ["community_facility", "building", "accessibility", "infrastructure", "site", "other"];
  var DOLA_CDBG_EXCLUDED_COUNTIES = { "Adams": 1, "Arapahoe": 1, "Broomfield": 1, "Denver": 1, "El Paso": 1, "Jefferson": 1, "Weld": 1 };
  var DOLA_CDBG_EXCLUDED_CITIES = {
    "arvada": 1, "aurora": 1, "boulder": 1, "castle rock": 1, "colorado springs": 1, "denver": 1,
    "fort collins": 1, "grand junction": 1, "greeley": 1, "lakewood": 1, "longmont": 1,
    "loveland": 1, "pueblo": 1, "thornton": 1, "westminster": 1
  };
  var MHFD_COUNTIES = { "Adams": 1, "Arapahoe": 1, "Boulder": 1, "Broomfield": 1, "Denver": 1, "Douglas": 1, "Jefferson": 1 };
  // Jefferson County cities that receive CDBG directly from HUD (so the county's Urban County program does not cover them).
  var JEFFCO_OWN_CDBG = { "arvada": 1, "lakewood": 1, "westminster": 1 };
  var ADAMS_URBAN_COUNTY = { "brighton": 1, "northglenn": 1, "federal heights": 1, "bennett": 1 };
  var ADAMS_OWN_PROGRAMS = { "arvada": 1, "aurora": 1, "thornton": 1, "westminster": 1, "commerce city": 1 };
  var ADAMS_OS_QUALIFIED = { "arvada": 1, "aurora": 1, "bennett": 1, "brighton": 1, "commerce city": 1, "federal heights": 1, "northglenn": 1, "thornton": 1, "westminster": 1 };
  var WELD_PARTICIPATING = {
    "ault": 1, "dacono": 1, "eaton": 1, "erie": 1, "evans": 1, "firestone": 1, "fort lupton": 1, "ft lupton": 1,
    "frederick": 1, "garden city": 1, "gilcrest": 1, "grover": 1, "hudson": 1, "johnstown": 1, "keenesburg": 1,
    "kersey": 1, "lasalle": 1, "la salle": 1, "lochbuie": 1, "mead": 1, "milliken": 1, "new raymer": 1, "nunn": 1,
    "pierce": 1, "platteville": 1, "severance": 1, "windsor": 1
  };

  function normCity(a) {
    return String(a.city || "").toLowerCase()
      .replace(/[.,]/g, " ")
      .replace(/\b(city|town|village) of\b/g, " ")
      .replace(/\b(colorado|co)\b\s*$/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^unincorporated\b.*$/, "unincorporated");
  }
  function cityIn(a, names) {
    var c = normCity(a);
    if (!c) return false;
    for (var i = 0; i < names.length; i++) {
      if (c === names[i]) return true;
    }
    return false;
  }
  function countyIs(a, name) { return a.county === name; }
  // A city program applies when the city matches, or when the county matches and no city was given.
  function cityOrCounty(a, cityNames, county) {
    if (cityIn(a, cityNames)) return true;
    return !normCity(a) && countyIs(a, county);
  }
  function orgIn(org, list) { return list.indexOf(org) !== -1; }
  function anyPurpose(a, list) {
    if (!list) return true;
    for (var i = 0; i < list.length; i++) {
      if (hasPurpose(a, list[i])) return true;
    }
    return false;
  }

  var FR_PROGRAMS = [
    // ---------------- State ----------------
    {
      id: "dola-eiaf", card: "state",
      name: "Energy/Mineral Impact Assistance Fund (EIAF)", agency: "DOLA, Division of Local Government",
      url: "https://dlg.colorado.gov/energy-mineral-impact-assistance-fund-grant-eiaf",
      who: "Political subdivisions only (towns, cities, counties, special districts); no nonprofits, businesses, or pass-through. Tier I up to $200,000, Tier II up to $750,000, with a 1:1 minimum match.",
      status: "Cycle 27-03 applications ran Nov. 2–Dec. 2, 2026; check DOLA for the next cycle.",
      purposes: null, where: function () { return true; },
      fit: function (a, c) {
        if (c.gov) return c.metro ? "possible" : "likely";
        if (a.org === "tribal" || a.org === "other") return "possible";
        return "none";
      }
    },
    {
      id: "dola-cdbg", card: "state",
      name: "State CDBG – Public Facilities", agency: "DOLA, Division of Local Government",
      url: "https://dlg.colorado.gov/community-development-block-grant-cdbg",
      who: "Non-entitlement local governments apply, and may apply on behalf of nonprofits; projects must benefit at least 51% low- and moderate-income people.",
      status: "DOLA expects the next construction application in late spring or early summer 2027.",
      purposes: FACILITY.concat(WATER, ["recreation"]), where: function () { return true; },
      fit: function (a, c) {
        if (DOLA_CDBG_EXCLUDED_COUNTIES[a.county] || cityIn(a, Object.keys(DOLA_CDBG_EXCLUDED_CITIES))) {
          return { fit: "none", note: "DOLA lists your county or city as excluded from State CDBG because it receives CDBG through its own entitlement program (see the local programs below)." };
        }
        return "possible";
      }
    },
    {
      id: "doh-cdbg", card: "state",
      name: "State CDBG – Housing", agency: "Colorado Division of Housing",
      url: "https://doh.colorado.gov/community-development-block-grant-cdbg",
      who: "Local governments apply, including on behalf of nonprofits, private developers, and housing authorities; uses include owner-occupied rehab, down payment help, and rental housing.",
      status: "Check the Division of Housing page for current funding rounds.",
      purposes: ["housing"], where: function () { return true; },
      fit: function () { return "possible"; }
    },
    {
      id: "dola-redi", card: "state",
      name: "Rural Economic Development Initiative (REDI)", agency: "DOLA, Division of Local Government",
      url: "https://dlg.colorado.gov/rural-economic-development-initiative",
      who: "Rural municipal and county governments (small counties and towns, as defined by DOLA); may pass funds through to some partners.",
      status: "DOLA says the next cycle will open; no date is posted.",
      purposes: null, where: function (a, c) { return c.gov && a.rural === "yes"; },
      fit: function () { return "possible"; }
    },
    {
      id: "dola-mainstreet", card: "state",
      name: "Colorado Main Street Program", agency: "DOLA, Division of Local Government",
      url: "https://dlg.colorado.gov/main-street",
      who: "Communities working on downtown revitalization, usually through the local government; offers technical assistance and some funding.",
      status: "Ongoing program; check DOLA for current offerings.",
      purposes: ["building", "site", "historic", "community_facility"], where: function (a, c) { return c.gov; },
      fit: function () { return "possible"; }
    },
    {
      id: "goco-ci", card: "state",
      name: "GOCO Community Impact", agency: "Great Outdoors Colorado",
      url: "https://www.goco.org/grants/programs/community-impact",
      who: "Cities, towns, counties, Title 32 special districts, land conservation organizations, and CPW; other nonprofits, schools, and libraries must partner with an eligible applicant. $100,000–$2 million.",
      status: "Concept papers due Jan. 21, 2027; applications due Mar. 11, 2027.",
      purposes: ["recreation"], where: function () { return true; },
      fit: function (a, c) {
        if (c.gov) return "likely";
        if (orgIn(a.org, ["church", "hoa", "small_business", "private_owner"])) return "none";
        return "possible";
      }
    },
    {
      id: "goco-land", card: "state",
      name: "GOCO Land Acquisition", agency: "Great Outdoors Colorado",
      url: "https://www.goco.org/grants/programs/land-acquisition",
      who: "Same eligible applicants as GOCO Community Impact; for buying land in fee simple with public access.",
      status: "Same 2027 cycle as Community Impact.",
      purposes: ["recreation"], where: function () { return true; },
      fit: function (a, c) {
        if (c.gov) return "possible";
        if (orgIn(a.org, ["church", "hoa", "small_business", "private_owner"])) return "none";
        return "possible";
      }
    },
    {
      id: "cwcb-wpg", card: "state",
      name: "Colorado Water Plan Grants", agency: "Colorado Water Conservation Board",
      url: "https://cwcb.colorado.gov/funding/colorado-water-plan-grants",
      who: "Governmental entities and private entities such as mutual ditch companies, nonprofit corporations, and partnerships; focused on Water Plan priorities rather than routine stormwater.",
      status: "Application deadlines are July 1 and Dec. 1 each year.",
      purposes: WATER, where: function () { return true; },
      fit: function () { return "possible"; }
    },
    {
      id: "cwcb-wsrf", card: "state",
      name: "Water Supply Reserve Fund (WSRF)", agency: "Colorado Water Conservation Board",
      url: "https://cwcb.colorado.gov/funding/water-supply-reserve-fund-grants",
      who: "Governmental and private applicants (including nonprofits and individuals); requests need approval from the local basin roundtable first.",
      status: "Deadlines every other month (Oct. 1, Dec. 1, Feb. 1, Apr. 1, June 1, Aug. 1).",
      purposes: WATER, where: function () { return true; },
      fit: function () { return "possible"; }
    },
    {
      id: "cwcb-loan", card: "state",
      name: "Water Project Loan Program", agency: "Colorado Water Conservation Board",
      url: "https://cwcb.colorado.gov/water-project-loan-program",
      who: "Public or private entities that can contract with the State; eligible uses include flood control projects. A loan, not a grant.",
      status: "Applications accepted year-round.",
      purposes: WATER, where: function () { return true; },
      fit: function () { return "possible"; }
    },
    {
      id: "cdphe-srf", card: "state",
      name: "State Revolving Fund (water, wastewater, stormwater)", agency: "CDPHE / Colorado Water Resources & Power Development Authority",
      url: "https://cdphe.colorado.gov/state-revolving-fund-information",
      who: "Publicly owned water, wastewater, and stormwater systems (and private nonprofit drinking water systems); projects must first be on the annual eligibility survey.",
      status: "The survey for the 2028 list opens May 1, 2027.",
      purposes: WATER.concat(["infrastructure"]), where: function () { return true; },
      fit: function (a, c) {
        if (c.gov) return "possible";
        if (orgIn(a.org, ["church", "private_owner", "small_business"])) return "none";
        return "possible";
      }
    },
    {
      id: "cdphe-wq", card: "state",
      name: "Water Quality Improvement Fund and related grants", agency: "CDPHE, Water Quality Control Division",
      url: "https://cdphe.colorado.gov/water-quality/funding-grants-and-loans/water-quality-grants",
      who: "Governmental agencies, public water systems, nonprofit stormwater administrators, watershed groups, and impacted landowners, depending on the request for applications.",
      status: "Offered through periodic requests for applications; check CDPHE for an open one.",
      purposes: ["stormwater", "drainage"], where: function () { return true; },
      fit: function () { return "possible"; }
    },
    {
      id: "cdphe-small", card: "state",
      name: "Small Communities Water and Wastewater Grants", agency: "CDPHE, Water Quality Control Division",
      url: "https://cdphe.colorado.gov/water-quality/funding-grants-and-loans/water-quality-grants",
      who: "Communities of 5,000 people or fewer: local governments, counties for unincorporated areas, and nonprofit water systems.",
      status: "CDPHE lists no anticipated request-for-applications date right now.",
      purposes: ["infrastructure"], where: function (a) { return a.rural === "yes"; },
      fit: function (a, c) {
        if (c.gov) return "possible";
        if (orgIn(a.org, ["church", "hoa", "private_owner", "small_business"])) return "none";
        return "possible";
      }
    },
    {
      id: "shf", card: "state",
      name: "State Historical Fund – Competitive Grants", agency: "History Colorado",
      url: "https://www.historycolorado.org/competitive-grants",
      who: "Owners of designated historic properties; 25% cash match for nonprofit or government owners, 50% for private owners. Physical work generally requires designation.",
      status: "Check History Colorado for the next deadline.",
      purposes: ["historic"], where: function () { return true; },
      fit: function (a, c) {
        if (a.historicStatus === "listed" && (c.gov || orgIn(a.org, ["nonprofit", "church", "community"]))) return "likely";
        return "possible";
      }
    },
    {
      id: "cdot-tap", card: "state",
      name: "Transportation Alternatives and Safe Routes to School", agency: "Colorado Department of Transportation",
      url: "https://www.codot.gov/programs/planning/grants/tap",
      who: "Local governments, transit and natural resource agencies, school districts and public or nonprofit private schools, tribal governments, and smaller MPOs; at least 20% match unless waived.",
      status: "Open: letters of intent due Dec. 15, 2026; applications through Feb. 19, 2027.",
      purposes: ["accessibility", "recreation"], where: function () { return true; },
      fit: function (a, c) {
        if (c.gov || a.org === "tribal") return "possible";
        if (orgIn(a.org, ["hoa", "private_owner", "small_business", "community"])) return "none";
        return "possible";
      }
    },
    {
      id: "chf", card: "foundation",
      name: "Colorado Health Foundation", agency: "Private foundation (statewide)",
      url: "https://coloradohealth.org/funding",
      who: "501(c)(3) organizations, Colorado public agencies, or groups with a fiscal sponsor; not for-profits or individuals. Faith-based groups can apply if services are open to all with no required religious activity. Capital requests are funded only occasionally.",
      status: "2027 deadlines: Feb. 15, June 15, and Oct. 15.",
      purposes: ["community_facility", "building", "accessibility", "housing", "recreation", "other"], where: function () { return true; },
      fit: function (a) {
        if (orgIn(a.org, ["small_business", "private_owner"])) return "none";
        return "possible";
      }
    },

    // ---------------- Regional ----------------
    {
      id: "mhfd", card: "local",
      name: "Mile High Flood District capital improvement cost-share", agency: "Mile High Flood District",
      url: "https://www.mhfd.org/stream-projects",
      who: "Local governments in the district request projects, which must be master planned, matched 50% by the local government, and owned and maintained by it.",
      status: "Projects are added through MHFD’s annual five-year capital plan with local governments.",
      purposes: WATER, where: function (a) { return !!MHFD_COUNTIES[a.county]; },
      fit: function (a, c) {
        if (c.gov) return "likely";
        return { fit: "none", note: "MHFD works with local governments; if this is a regional drainage problem, your city or county is the one to raise it with MHFD." };
      }
    },

    // ---------------- Denver ----------------
    {
      id: "den-host", card: "local",
      name: "Denver HOST funding opportunities (CDBG/HOME and city funds)", agency: "City and County of Denver, Department of Housing Stability",
      url: "https://www.denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Department-of-Housing-Stability/Partner-Resources/Funding-Opportunities-Procurement-Resources",
      who: "Organizations responding to HOST’s competitive solicitations, mostly housing and homelessness services and housing projects.",
      status: "HOST posts upcoming solicitations for 2027 on this page.",
      purposes: ["housing", "community_facility"], where: function (a) { return countyIs(a, "Denver") || cityIn(a, ["denver"]); },
      fit: function () { return "possible"; }
    },
    {
      id: "den-crn", card: "local",
      name: "Climate Resilient Neighborhoods Mini Grants", agency: "City and County of Denver, Office of Climate Action, Sustainability & Resiliency",
      url: "https://denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Climate-Action-Sustainability-and-Resiliency/Take-Action/Nonprofit/Neighborhood-Grant",
      who: "501(c)(3)s or groups with a fiscal sponsor, neighborhood organizations, and tribal or Indigenous entities; up to $50,000.",
      status: "The 2026 round is closed.",
      purposes: ["drainage", "stormwater", "site", "recreation", "community_facility", "building", "other"], where: function (a) { return countyIs(a, "Denver") || cityIn(a, ["denver"]); },
      fit: function (a) {
        if (orgIn(a.org, ["small_business", "private_owner", "municipality"])) return "none";
        return "possible";
      }
    },
    {
      id: "den-facade", card: "local",
      name: "Business Façade Improvement grants", agency: "Denver Economic Development & Opportunity",
      url: "https://www.denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Economic-Development-Opportunity/Business-Support/Build-Your-Business/Business-Fa%c3%a7ade-Improvement",
      who: "Owners and businesses in for-profit commercial buildings; grants of $25,000–$75,000.",
      status: "Currently closed.",
      purposes: ["building", "historic", "site", "accessibility"], where: function (a) { return (countyIs(a, "Denver") || cityIn(a, ["denver"])) && orgIn(a.org, ["small_business", "private_owner"]); },
      fit: function () { return "possible"; }
    },
    {
      id: "den-build", card: "local",
      name: "BUILD Denver small-business loans", agency: "Denver Economic Development & Opportunity with Colorado Enterprise Fund",
      url: "https://www.denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Economic-Development-Opportunity/Business-Support/Fund-and-Finance-Your-Business",
      who: "Denver small businesses; loans up to $350,000 at a subsidized rate (4.99% when announced).",
      status: "Applications opened June 1, 2026.",
      purposes: null, where: function (a) { return (countyIs(a, "Denver") || cityIn(a, ["denver"])) && a.org === "small_business"; },
      fit: function () { return "possible"; }
    },

    // ---------------- Jefferson County / Golden / Lakewood / Arvada ----------------
    {
      id: "jeffco-cdbg", card: "local",
      name: "Jefferson County CDBG (Urban County)", agency: "Jefferson County Community Development",
      url: "https://www.jeffco.us/2662/Grants-Programs",
      who: "Used only in Edgewater, Golden, Lakeside, Morrison, Wheat Ridge, and unincorporated Jefferson County, mainly for housing.",
      status: "Check the county page for the current cycle.",
      purposes: ["housing", "community_facility", "building", "accessibility", "infrastructure"], where: function (a) { return countyIs(a, "Jefferson"); },
      fit: function (a) {
        if (JEFFCO_OWN_CDBG[normCity(a)]) {
          return { fit: "none", note: "Your city receives CDBG directly from HUD, so Jefferson County’s Urban County CDBG (Edgewater, Golden, Lakeside, Morrison, Wheat Ridge, and unincorporated areas) does not cover it; see your city’s program." };
        }
        return "possible";
      }
    },
    {
      id: "jeffco-home", card: "local",
      name: "Jefferson County HOME Consortium", agency: "Jefferson County Community Development",
      url: "https://www.jeffco.us/2662/Grants-Programs",
      who: "Rolling applications from municipalities, governments, nonprofits, and private or nonprofit housing developers, for affordable housing.",
      status: "Rolling applications.",
      purposes: ["housing"], where: function (a) { return countyIs(a, "Jefferson"); },
      fit: function () { return "possible"; }
    },
    {
      id: "golden-tc", card: "local",
      name: "Golden Thriving Communities Grants", agency: "City of Golden",
      url: "https://www.cityofgolden.gov/government/grants/index.php",
      who: "501(c)(3) or other tax-exempt organizations whose primary service population includes Golden residents; Tier 1 up to $10,000, Tier 2 up to $1,500.",
      status: "The 2027 program is accepting applications.",
      purposes: null, where: function (a, c) { return cityIn(a, ["golden"]) && !c.gov; },
      fit: function (a) {
        if (orgIn(a.org, ["small_business", "private_owner"])) return "none";
        return a.org === "nonprofit" ? "likely" : "possible";
      }
    },
    {
      id: "golden-biz", card: "local",
      name: "Golden small-business grants (DDA, Economic Development Commission, GURA)", agency: "City of Golden and partner authorities",
      url: "https://www.cityofgolden.gov/government/grants/index.php",
      who: "Locally owned small businesses and commercial property in Golden; most pay 50% of project costs, from $5,000 up to $15,000 depending on the program and district.",
      status: "Each program has its own window (the EDC grant runs May 1–June 30).",
      purposes: ["building", "site", "historic", "accessibility", "other"], where: function (a) { return cityIn(a, ["golden"]) && orgIn(a.org, ["small_business", "private_owner"]); },
      fit: function () { return "possible"; }
    },
    {
      id: "lakewood-cgp", card: "local",
      name: "Lakewood Community Grant Program", agency: "City of Lakewood with the Lakewood Legacy Foundation",
      url: "https://www.lakewoodco.gov/Local-Government/Departments/City-Managers-Office/Community-Grant-Program",
      who: "501(c)(3) Colorado nonprofits based in Jefferson County, three or more years old, serving Lakewood residents; requests of $5,000 or less recommended.",
      status: "Applications open each year Feb. 1–Mar. 31.",
      purposes: null, where: function (a, c) { return cityIn(a, ["lakewood"]) && !c.gov; },
      fit: function (a) {
        if (orgIn(a.org, ["hoa", "small_business", "private_owner"])) return "none";
        return a.org === "nonprofit" ? "likely" : "possible";
      }
    },
    {
      id: "lakewood-cdbg", card: "local",
      name: "Lakewood CDBG", agency: "City of Lakewood Planning Department",
      url: "https://www.lakewoodco.gov/Local-Government/Departments/Sustainability-and-Community-Development/CDBG-Main-Page",
      who: "Projects run by city departments and nonprofit partners serving low-income and special-needs residents.",
      status: "Ask the city’s CDBG program manager about the next cycle.",
      purposes: FACILITY.concat(["housing"]), where: function (a) { return cityIn(a, ["lakewood"]); },
      fit: function () { return "possible"; }
    },
    {
      id: "arvada-cdbg", card: "local",
      name: "Arvada CDBG and Human Services Funding", agency: "City of Arvada, Housing Preservation and Resources",
      url: "https://www.arvadaco.gov/418/Human-Services-and-Community-Development",
      who: "501(c)(3) or 509(a) nonprofits whose projects mainly serve low- and moderate-income Arvada residents; covers housing, public facilities, and public services.",
      status: "Annual request for applications.",
      purposes: null, where: function (a, c) { return cityIn(a, ["arvada"]) && !c.gov; },
      fit: function (a) {
        if (orgIn(a.org, ["hoa", "small_business", "private_owner"])) return "none";
        return "possible";
      }
    },

    // ---------------- Adams County and cities ----------------
    {
      id: "adams-cdbg", card: "local",
      name: "Adams County CDBG (Urban County)", agency: "Adams County Community & Economic Development",
      url: "https://adamscountyco.gov/our-county/community-economic-development/housing-policy-and-community-investments/community-development-block-grant/",
      who: "Only Urban County governments apply (Brighton, Northglenn, Federal Heights, Bennett, and unincorporated Adams County); others would need one of them to sponsor the project.",
      status: "Check the county page for the current cycle.",
      purposes: FACILITY.concat(WATER, ["housing", "recreation"]), where: function (a) { return countyIs(a, "Adams"); },
      fit: function (a, c) {
        var city = normCity(a);
        if (city && ADAMS_OWN_PROGRAMS[city]) return { fit: "none", note: "Your city receives CDBG on its own, so Adams County’s Urban County CDBG does not cover it; see your city’s program." };
        if (c.gov && city && (ADAMS_URBAN_COUNTY[city] || city === "unincorporated")) return "likely";
        return "possible";
      }
    },
    {
      id: "adams-home", card: "local",
      name: "Adams County HOME", agency: "Adams County Community & Economic Development",
      url: "https://adamscountyco.gov/our-county/community-economic-development/housing-policy-and-community-investments/reports-policy/subrecipient-resources/",
      who: "CHDOs, public housing authorities, for-profit developers, and 501(c)(3) or (c)(4) nonprofits, for affordable housing.",
      status: "Check the county page for current funding.",
      purposes: ["housing"], where: function (a) { return countyIs(a, "Adams"); },
      fit: function () { return "possible"; }
    },
    {
      id: "adams-os", card: "local",
      name: "Adams County Open Space Grants", agency: "Adams County Parks, Open Space & Cultural Arts",
      url: "https://adamscountyco.gov/our-county/parks-open-space-cultural-arts/trails-open-space/sales-tax/adams-county-open-space-grant-application-active-use/",
      who: "Qualified jurisdictions (Adams County, its sales-tax cities, and park districts) apply; other governments and nonprofits may apply with a qualified jurisdiction’s sponsorship. HOAs are not eligible.",
      status: "The fall 2026 round was due July 31; check the county page for the next round.",
      purposes: ["recreation", "site"], where: function (a) { return countyIs(a, "Adams"); },
      fit: function (a, c) {
        if (a.org === "hoa") return "none";
        if (c.gov && (ADAMS_OS_QUALIFIED[normCity(a)] || !normCity(a) || normCity(a) === "unincorporated")) return "likely";
        return "possible";
      }
    },
    {
      id: "thornton-cdbg", card: "local",
      name: "Thornton CDBG", agency: "City of Thornton, Community Programs",
      url: "https://www.thorntonco.gov/community-culture/community-connections-resources-grants/community-development-block-grants",
      who: "City CDBG program for low- and moderate-income residents; ask the CDBG team how outside organizations take part.",
      status: "Check the city page for the next cycle.",
      purposes: null, where: function (a) { return cityIn(a, ["thornton"]); },
      fit: function () { return "possible"; }
    },
    {
      id: "westminster-cdbg", card: "local",
      name: "Westminster CDBG and HOME", agency: "City of Westminster, Economic Development",
      url: "https://www.westminsterco.gov/804/Community-Development-Block-Grant-CDBG",
      who: "City CDBG and HOME funds for low- and moderate-income residents and neighborhoods; the CDBG team keeps an email list for updates.",
      status: "Check the city page for the next cycle.",
      purposes: null, where: function (a) { return cityIn(a, ["westminster"]); },
      fit: function () { return "possible"; }
    },
    {
      id: "c3-cdbg", card: "local",
      name: "Commerce City CDBG", agency: "City of Commerce City, Community Development",
      url: "https://www.c3gov.com/Residents/Resident-Programs-and-Resources/Community-Development-Block-Grant-CDBG",
      who: "Normally takes nonprofit applications for activities that benefit low- and moderate-income residents.",
      status: "Not accepting new program or funding applications right now.",
      inactive: true,
      purposes: null, where: function (a) { return cityIn(a, ["commerce city"]); },
      fit: function () { return "possible"; }
    },
    {
      id: "aurora-nig", card: "local",
      name: "Aurora Neighborhood Improvement Grant Program", agency: "City of Aurora, Housing and Community Services",
      url: "https://www.auroragov.org/UserFiles/Servers/Server_1881137/File/Departments/Community%20Engagement/Proof-2_Neighborhood_Improvement_Grant_Program_HCS_Booklet_8.5x11.pdf",
      who: "HOAs and registered neighborhood organizations led by residents; up to $5,000 per project, and top-scoring projects cover at least 50% with match or sweat equity.",
      status: "The 2026 deadline was Apr. 17; watch the city for the next round.",
      purposes: ["site", "recreation", "community_facility", "accessibility", "other"], where: function (a, c) { return cityIn(a, ["aurora"]) && !c.gov; },
      fit: function (a) {
        if (orgIn(a.org, ["hoa", "community"])) return "likely";
        return "possible";
      }
    },

    // ---------------- Arapahoe County and cities ----------------
    {
      id: "arapahoe-cdbg", card: "local",
      name: "Arapahoe County CDBG", agency: "Arapahoe County Community Resources",
      url: "https://www.arapahoeco.gov/Your-County/County-Departments/Community-Resources/Community-Impact/Community-Development-Block-Grants",
      who: "Nonprofits, housing authorities, governments, and some for-profits serving the county outside Aurora (Aurora has its own program).",
      status: "The 2026 applications closed Mar. 13, 2026; watch for the next cycle.",
      purposes: null, where: function (a) { return countyIs(a, "Arapahoe"); },
      fit: function (a) {
        if (cityIn(a, ["aurora"])) return { fit: "none", note: "Arapahoe County’s CDBG excludes Aurora, which runs its own program." };
        return "possible";
      }
    },
    {
      id: "arapahoe-os", card: "local",
      name: "Arapahoe County Open Spaces grants", agency: "Arapahoe County Open Spaces",
      url: "https://www.arapahoeco.gov/Your-County/County-Departments/Open-Spaces/Our-Work/Grant-and-Shareback-Programs/Grant-Opportunities",
      who: "Competitive open space grants awarded to municipalities and special districts; others would need one of them as a partner.",
      status: "Check the county page for the next cycle.",
      purposes: ["recreation"], where: function (a) { return countyIs(a, "Arapahoe"); },
      fit: function () { return "possible"; }
    },
    {
      id: "centennial-cg", card: "local",
      name: "Centennial Community Grant Programs", agency: "City of Centennial",
      url: "https://centennialco.gov/Government/City-Projects-and-Initiatives/Community-Grant-Program",
      who: "Residents, HOAs, and community organizations in Centennial; Large Community Improvement grants up to $10,000 and Neighborhood Engagement grants up to $500 per event.",
      status: "Neighborhood Engagement grants open until funds run out; the 2026 Large Community Improvement round closed Apr. 1.",
      purposes: ["site", "recreation", "community_facility", "other"], where: function (a, c) { return cityIn(a, ["centennial"]) && !c.gov; },
      fit: function (a) {
        if (orgIn(a.org, ["hoa", "community"])) return "likely";
        return "possible";
      }
    },

    // ---------------- Douglas County ----------------
    {
      id: "castlerock-cdbg", card: "local",
      name: "Castle Rock CDBG", agency: "Town of Castle Rock",
      url: "https://www.crgov.com/CDBG",
      who: "Town program; so far used for senior services and accessibility at Town facilities. Ask the Town how outside groups can take part.",
      status: "About $294,709 for Oct. 2026–Sept. 2027.",
      purposes: null, where: function (a) { return cityIn(a, ["castle rock"]); },
      fit: function () { return "possible"; }
    },

    // ---------------- Boulder County / Boulder / Longmont / Broomfield ----------------
    {
      id: "boulder-wc", card: "local",
      name: "Boulder County Worthy Cause capital funding", agency: "Boulder County",
      url: "https://bouldercounty.gov/government/your-taxes-at-work/worthy-cause-sales-tax/",
      who: "Nonprofit human service agencies and housing authorities serving Boulder County, for capital projects such as facility improvements, purchase, construction, or debt reduction.",
      status: "The 2027 round closed Aug. 5, 2026; it runs once a year.",
      purposes: ["community_facility", "building", "accessibility", "housing", "site", "other"], where: function (a) { return countyIs(a, "Boulder"); },
      fit: function (a) {
        if (orgIn(a.org, ["hoa", "small_business", "private_owner"])) return "none";
        return a.org === "nonprofit" ? "likely" : "possible";
      }
    },
    {
      id: "boulder-city", card: "local",
      name: "City of Boulder CDBG, HOME, and Affordable Housing Fund", agency: "City of Boulder, Housing and Human Services",
      url: "https://bouldercolorado.gov/services/affordable-housing-investments",
      who: "Organizations doing affordable housing and community development capital projects that benefit low- and moderate-income people in Boulder.",
      status: "The city says local funding for 2026–2027 is largely committed; contact housing staff first.",
      purposes: ["housing", "community_facility", "building", "accessibility"], where: function (a) { return cityIn(a, ["boulder"]); },
      fit: function () { return "possible"; }
    },
    {
      id: "longmont", card: "local",
      name: "Longmont Affordable Housing Fund (plus CDBG and HOME when offered)", agency: "City of Longmont, Housing and Community Investment",
      url: "https://longmontcolorado.gov/housing-and-community-investment/grant-funding-information/",
      who: "Affordable housing projects in Longmont; CDBG and HOME were not open for 2026 applications.",
      status: "The 2026 round was due Apr. 27, 2026.",
      purposes: ["housing"], where: function (a) { return cityIn(a, ["longmont"]); },
      fit: function () { return "possible"; }
    },
    {
      id: "broomfield-np", card: "local",
      name: "Broomfield Nonprofit Grants Program", agency: "City and County of Broomfield with the Broomfield Community Foundation",
      url: "https://www.broomfield.org/2990/Nonprofit-Grants-and-Management",
      who: "Nonprofits only, serving Broomfield with human services missions; a pre-qualification form is required.",
      status: "Pre-qualification reopens in August 2027.",
      purposes: null, where: function (a, c) { return (countyIs(a, "Broomfield") || cityIn(a, ["broomfield"])) && !c.gov; },
      fit: function (a) {
        if (orgIn(a.org, ["hoa", "small_business", "private_owner"])) return "none";
        return "possible";
      }
    },

    // ---------------- Larimer: Fort Collins / Loveland ----------------
    {
      id: "fc-cp", card: "local",
      name: "Fort Collins Competitive Process (CDBG, HOME, city funds)", agency: "City of Fort Collins, Social Sustainability",
      url: "https://www.fcgov.com/socialsustainability/competitive-process",
      who: "501(c)(3)s, housing authorities, affordable housing developers (nonprofit or for-profit), fiscally hosted groups, and public entities; not individuals. Faith-based groups qualify if they serve everyone.",
      status: "2027 applications open in January 2027.",
      purposes: null, where: function (a) { return cityIn(a, ["fort collins"]); },
      fit: function (a) {
        if (orgIn(a.org, ["private_owner", "hoa"])) return "none";
        return "possible";
      }
    },
    {
      id: "loveland-cdbg", card: "local",
      name: "Loveland CDBG", agency: "City of Loveland, Community Partnership Office",
      url: "https://www.lovgov.org/services/community-partnership-office/community-development-block-grant",
      who: "Organizations that provide housing or reduce poverty in Loveland.",
      status: "Annual cycle with a pre-application early in the year (the 2026 pre-application was due Mar. 12).",
      purposes: null, where: function (a, c) { return cityIn(a, ["loveland"]) && !c.gov; },
      fit: function () { return "possible"; }
    },

    // ---------------- Weld County / Greeley ----------------
    {
      id: "weld-cdbg", card: "local",
      name: "Weld County CDBG (Urban County)", agency: "Weld County Community Development",
      url: "https://www.weld.gov/Government/County-Programs/Community-Development/Who-can-apply",
      who: "Only Weld County and its participating towns and cities apply (Greeley has its own program); past awards include water lines, drainage and street work, ADA ramps, and senior centers.",
      status: "Annual cycle; the last round was due Dec. 31, 2025.",
      purposes: null, where: function (a) { return countyIs(a, "Weld"); },
      fit: function (a, c) {
        var city = normCity(a);
        if (city === "greeley") return { fit: "none", note: "Greeley receives CDBG directly, so Weld County’s program does not cover it." };
        if (c.gov && (!city || city === "unincorporated" || WELD_PARTICIPATING[city])) return "likely";
        return "possible";
      }
    },
    {
      id: "greeley-nig", card: "local",
      name: "Greeley Neighborhood Improvement Grant", agency: "City of Greeley, Neighborhood Resource Office",
      url: "https://greeleyco.gov/news/2026/20260210-city-program-offers-residents-an-opportunity-to-beautify-improve-their-neighborhood",
      who: "Neighborhoods, blocks, and HOAs, through a contact who can speak for a defined area; up to $2,500 for permanent improvements.",
      status: "The 2026 window was Mar. 1–Apr. 15.",
      purposes: ["site", "recreation", "community_facility", "accessibility", "other"], where: function (a, c) { return cityIn(a, ["greeley"]) && !c.gov; },
      fit: function (a) {
        if (orgIn(a.org, ["hoa", "community"])) return "likely";
        return "possible";
      }
    },

    // ---------------- El Paso County / Colorado Springs ----------------
    {
      id: "epc-cdbg", card: "local",
      name: "El Paso County CDBG", agency: "El Paso County Economic Development",
      url: "https://admin.elpasoco.com/economic-development/community-initiatives/cdbg/cdbg-application-cycle/",
      who: "Nonprofits, municipalities, all-inclusive faith-based groups, microenterprises (3 or fewer employees), and similar, for projects serving low- and moderate-income residents outside Colorado Springs; $20,000–$200,000 suggested.",
      status: "2027 applications open Jan. 4–Feb. 2, 2027; first-time applicants must meet with staff first.",
      purposes: null, where: function (a) { return countyIs(a, "El Paso"); },
      fit: function (a) {
        if (cityIn(a, ["colorado springs"])) return { fit: "none", note: "El Paso County’s CDBG must serve residents outside Colorado Springs city limits; the city runs its own program." };
        if (orgIn(a.org, ["hoa", "private_owner"])) return "none";
        return "possible";
      }
    },
    {
      id: "cos-cdbg", card: "local",
      name: "Colorado Springs CDBG Public Facilities", agency: "City of Colorado Springs, Housing and Homelessness Response",
      url: "https://coloradosprings.gov/public-facilities-cdbg-public-facilities",
      who: "501(c)(3)/509(a) nonprofits and public agencies serving low- and moderate-income residents.",
      status: "The city says no funding is available for competitive grants right now.",
      inactive: true,
      purposes: null, where: function (a) { return cityIn(a, ["colorado springs"]); },
      fit: function (a) {
        if (orgIn(a.org, ["hoa", "small_business", "private_owner"])) return "none";
        return "possible";
      }
    },

    // ---------------- Pueblo ----------------
    {
      id: "pueblo-cdbg", card: "local",
      name: "City of Pueblo CDBG (2027 funding)", agency: "City of Pueblo, Housing & Citizen Services",
      url: "https://www.pueblo.us/DocumentCenter/View/46698/Pueblo-CDBG-NOFA-2027",
      who: "Nonprofits, public agencies, and other qualified entities with an eligible Pueblo project; public services, public improvements, and housing.",
      status: "Applications due Tuesday, Dec. 15, 2026, at 5 p.m.",
      purposes: null, where: function (a) { return cityOrCounty(a, ["pueblo"], "Pueblo"); },
      fit: function () { return "possible"; }
    }
  ];

  function frontRangePrograms(a, ctx) {
    var out = { state: [], local: [], foundation: [] };
    if (!isCO(a)) return out;
    var rank = { likely: 0, possible: 1, none: 2 };
    var seen = {};
    FR_PROGRAMS.forEach(function (p) {
      if (seen[p.id]) return;
      if (!anyPurpose(a, p.purposes)) return;
      if (!p.where(a, ctx)) return;
      var r = p.fit(a, ctx);
      var fit = typeof r === "string" ? r : r.fit;
      var note = typeof r === "string" ? "" : (r.note || "");
      if (p.inactive && fit === "likely") fit = "possible";
      seen[p.id] = true;
      out[p.card].push({
        id: p.id, name: p.name, agency: p.agency, url: p.url,
        who: note || p.who, status: p.status, fit: fit
      });
    });
    ["state", "local", "foundation"].forEach(function (k) {
      out[k].sort(function (x, y) { return rank[x.fit] - rank[y.fit]; });
    });
    return out;
  }

  function getAnswers() {
    var countySelect = fieldValue("assess-county");
    var countyText = fieldValue("assess-county-text");
    var state = fieldValue("assess-state");
    return {
      org: radioValue("org"),
      purposes: checkedValues("purpose"),
      historicStatus: radioValue("historic_status"),
      state: state,
      county: state === "Colorado" ? countySelect : countyText,
      city: fieldValue("assess-city"),
      rural: radioValue("rural"),
      budget: fieldValue("assess-budget"),
      stage: radioValue("stage"),
      match: radioValue("match"),
      budgetReady: radioValue("budget_ready"),
      resources: checkedValues("resources"),
      propertyType: radioValue("property_type"),
      sponsor: radioValue("sponsor"),
      site: radioValue("site"),
      lmi: radioValue("lmi"),
      c3: radioValue("c3"),
      name: fieldValue("assess-name"),
      email: fieldValue("assess-email"),
      consent: !!document.getElementById("assess-consent") && document.getElementById("assess-consent").checked,
      honey: fieldValue("assess-honey")
    };
  }

  function joinLabels(values, map) {
    return values.map(function (v) { return map[v] || v; }).join(", ");
  }

  function locationLine(a) {
    var parts = [];
    if (a.city) parts.push(a.city);
    if (a.county) parts.push(a.county + (isCO(a) ? " County" : ""));
    if (a.state) parts.push(a.state);
    return parts.join(", ") || "Not provided";
  }

  function setLive(text) {
    if (live) live.textContent = text;
  }

  function showError(msg) {
    if (!errorBox) return;
    errorBox.hidden = !msg;
    errorBox.textContent = msg || "";
    if (msg) {
      errorBox.focus();
    }
  }

  function updateProgress() {
    var label = "Step " + current + " of " + TOTAL_STEPS;
    var el = document.getElementById("assess-step-label");
    if (el) el.textContent = label;
    if (bar) {
      bar.style.width = Math.round((current / TOTAL_STEPS) * 100) + "%";
      bar.setAttribute("aria-valuenow", String(current));
    }
    setLive(label);
  }

  function showPanel(step) {
    $all(".assess-step", form).forEach(function (panel) {
      var n = Number(panel.getAttribute("data-step"));
      var active = n === step;
      panel.hidden = !active;
      panel.classList.toggle("is-active", active);
    });
    form.hidden = false;
    results.hidden = true;
    current = step;
    updateProgress();
    var heading = form.querySelector('.assess-step[data-step="' + step + '"] .assess-step-title');
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus();
    }
    var progressWrap = document.getElementById("assess-progress");
    if (progressWrap) progressWrap.hidden = false;
  }

  function toggleConditionals() {
    var state = fieldValue("assess-state");
    var coWrap = document.getElementById("assess-county-co-wrap");
    var otherWrap = document.getElementById("assess-county-other-wrap");
    var isColorado = state === "Colorado";
    if (coWrap) coWrap.hidden = !isColorado;
    if (otherWrap) otherWrap.hidden = isColorado;
    var historicWrap = document.getElementById("assess-historic-wrap");
    var historicOn = checkedValues("purpose").indexOf("historic") !== -1;
    if (historicWrap) historicWrap.hidden = !historicOn;
    var org = radioValue("org");
    var propertyWrap = document.getElementById("assess-property-wrap");
    if (propertyWrap) propertyWrap.hidden = org !== "private_owner";
    var sponsorWrap = document.getElementById("assess-sponsor-wrap");
    if (sponsorWrap) sponsorWrap.hidden = !asksSponsor(org);
    var c3Wrap = document.getElementById("assess-c3-wrap");
    if (c3Wrap) c3Wrap.hidden = !asksC3(org);
  }

  function validateStep(step) {
    var a = getAnswers();
    if (step === 1 && !a.org) return "Please choose an organization type to continue.";
    if (step === 1 && a.org === "private_owner" && !a.propertyType) return "Please tell me what kind of property it is, or select “Not sure.”";
    if (step === 2 && !a.purposes.length) return "Please select at least one project purpose to continue.";
    if (step === 2 && hasPurpose(a, "historic") && !a.historicStatus) {
      return "Please tell me whether the property is listed or eligible for historic designation.";
    }
    if (step === 3) {
      if (!a.state) return "Please choose a state to continue.";
      if (!a.rural) return "Please answer the community-size question. It helps me understand whether USDA Rural Development may be relevant.";
    }
    if (step === 4) {
      if (!a.budget) return "Please choose an estimated budget range, or select “Not sure yet.”";
      if (!a.stage) return "Please choose the project’s current stage to continue.";
    }
    if (step === 5) {
      if (!a.match) return "Please tell me whether matching funds are available.";
      if (!a.budgetReady) return "Please tell me whether there is an established budget.";
    }
    if (step === 6 && a.email) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email)) {
        return "That email address doesn’t look complete. You can leave it blank if you prefer.";
      }
    }
    return "";
  }

  function evaluate(a) {
    var pathways = [];
    var org = a.org;
    var metro = likelyMetro(a);
    var ruralYes = a.rural === "yes";
    var ruralNo = a.rural === "no";
    var ruralUnsure = a.rural === "not_sure";
    var colorado = isCO(a);
    var publicLike = isGov(org) || isCharitable(org) || org === "tribal" || org === "other";
    var cfApplicant = isGov(org) || org === "nonprofit" || org === "community" || org === "tribal";
    // Churches (through a community-based nonprofit corporation, for non-worship facilities) and "Other" organizations can't be ruled in or out from the answers alone.
    var cfMaybeApplicant = org === "church" || org === "other";
    var cdbgForProfit = org === "small_business" || (org === "private_owner" && (hasPurpose(a, "housing") || hasPurpose(a, "historic")));
    var waterRelated = hasPurpose(a, "drainage") || hasPurpose(a, "stormwater");
    // Every purpose on the form (including drainage, stormwater, recreation, historic preservation, and "Other") can be a CDBG-eligible public facility, infrastructure, or preservation activity, so none of them rules out the federal paths on its own.
    var communityLike = a.purposes.length > 0;

    if (publicLike && communityLike) {
      pathways.push({
        id: "federal",
        title: "Federal grants",
        fit: "possible",
        why: "Several federal programs support community facilities, infrastructure, housing, and related improvements. In practice, many of those dollars reach a project through a state or local program rather than a direct application to a federal agency.",
        considerations: "The federal paths I most often review with clients are CDBG and, in eligible rural areas, USDA Rural Development Community Facilities. Other federal sources sometimes exist depending on the project, but I don’t want to name a program here unless it is a realistic starting point. Confirm current rules with each program."
      });
    }

    if (colorado) {
      var stateWhy = [];
      var stateConsider = [];
      var stateFit = "possible";

      if (isGov(org)) {
        stateWhy.push("Colorado Department of Local Affairs (DOLA) programs, including the Energy/Mineral Impact Assistance Fund, can be a relevant path for eligible local-government projects.");
        stateConsider.push("DOLA’s EIAF program is generally open to political subdivisions of the state (municipalities, counties, special districts, and similar). Private businesses and nonprofits are not eligible applicants, and DOLA states that local governments may not act as a pass-through to fund them. EIAF is funded by energy and mineral severance taxes and federal mineral lease revenue, and DOLA prioritizes and scores applicants that are impacted by energy and mineral development, with an emphasis on rural local governments, so a Denver-metro applicant is generally a weaker fit. DOLA asks applicants to talk with a Regional Manager before applying, and many awards require a local match (often 1:1 on common EIAF grant tiers). Confirm current requirements with DOLA.");
        stateFit = metro ? "possible" : "likely";
      } else {
        stateWhy.push("Some Colorado state programs can still be relevant, though several are designed first for local governments.");
        stateConsider.push("DOLA’s Energy/Mineral Impact Assistance Fund is open only to political subdivisions; private businesses and nonprofits are not eligible applicants, and DOLA states that local governments may not act as a pass-through to fund them. A local government can apply only for its own public project, so talk with your city or county and DOLA’s Regional Manager before assuming this is an option.");
      }

      if (hasPurpose(a, "historic")) {
        stateWhy.push("History Colorado’s State Historical Fund (SHF) supports historic preservation projects and is available statewide, including in the Denver metro area.");
        if (a.historicStatus === "listed") {
          stateConsider.push("SHF Competitive Grants currently require a 25% cash match of total project costs for nonprofit or governmental entity owners and a 50% cash match for private or for-profit owners. If the project includes physical work, a National, State, or local designation is generally required before you apply. If the property has only been determined eligible and is not yet listed or locally designated, confirm with History Colorado whether that satisfies the designation requirement.");
        } else if (a.historicStatus === "maybe") {
          stateConsider.push("If the work is physical, SHF generally requires a National, State, or local designation before you apply. If the property is moving toward designation, that is worth confirming with History Colorado. Competitive Grants currently require a 25% cash match of total project costs for nonprofit or governmental entity owners and a 50% cash match for private or for-profit owners.");
        } else {
          stateConsider.push("If the project includes physical work, SHF generally requires a National, State, or local historic designation before you apply. Competitive Grants currently require a 25% cash match of total project costs for nonprofit or governmental entity owners and a 50% cash match for private or for-profit owners. Confirm current rules with History Colorado.");
        }
        if (stateFit !== "likely") stateFit = "possible";
      }

      if (hasPurpose(a, "recreation")) {
        stateWhy.push("Great Outdoors Colorado (GOCO) grants can support eligible parks, trails, and open-space projects in communities across the state, including metro areas.");
        stateConsider.push("GOCO funding is generally available to Colorado cities, towns, and counties; certain Title 32 special districts; land conservation organizations; and Colorado Parks and Wildlife. School districts, libraries, and other nonprofit organizations (other than eligible land conservation organizations) are not eligible to apply directly, though they may be able to partner with an eligible local government or land trust. Confirm current eligibility with GOCO.");
        if (isGov(org)) stateFit = "likely";
      }

      if (waterRelated) {
        stateWhy.push("Because the project involves drainage or stormwater, Colorado Water Conservation Board (CWCB) water-related grants or loans may be worth a closer look, depending on the scope.");
        stateConsider.push("CWCB programs (including Water Plan Grants and Watershed Restoration Grants) generally prioritize raw water supply, conservation, watershed health, and related work — not typical treated-water or routine urban stormwater treatment projects. Eligible applicants can include local governments, districts, tribes, and, for some programs, nonprofits or other private entities. This is only a starting point; please confirm with CWCB whether your specific project is a fit.");
      }

      if (!isGov(org) && !hasPurpose(a, "historic") && !hasPurpose(a, "recreation") && !waterRelated) {
        stateWhy.push("Other Colorado state or local opportunities may still apply, depending on the program’s own rules.");
      }

      pathways.push({
        id: "state",
        title: "State grants & programs",
        fit: stateFit,
        why: stateWhy.join(" "),
        considerations: stateConsider.join(" ")
      });
    } else {
      pathways.push({
        id: "state",
        title: "State grants & programs",
        fit: "possible",
        why: "State and local funding opportunities vary widely outside Colorado. I focus much of my funding work on Colorado programs, but the same idea applies: the best starting point is the state and local agencies that serve your area.",
        considerations: "I can help you think through what to look for, and you will still need to confirm eligibility and current requirements with the programs themselves."
      });
    }

    pathways.push({
      id: "local",
      title: "Local government programs",
      fit: isGov(org) || (metro && !isForProfit(org) && org !== "hoa" && org !== "church") ? "likely" : "possible",
      why: metro
        ? "In Denver-metro and other Front Range communities, city or county programs — and partnerships with an eligible local government — are often a practical place to start."
        : "City, county, and other local programs can be a practical path, either as direct funding or as a partner on a larger state or federal application.",
      considerations: isGov(org)
        ? "As a local government, you may be able to apply directly or help sponsor a community project. Program rules, cycles, and match requirements vary. Confirm current opportunities with the relevant city or county."
        : "Nonprofits and many other applicants typically work through an eligible local government rather than applying on their own. I can help you think through who the applicant or partner might be." +
          (org === "church" ? " Public programs generally can’t pay for worship space, so they tend to fit a church’s community-use spaces or programs rather than the sanctuary." : "")
    });

    if (publicLike || cdbgForProfit) {
      var cdbgWhy = "CDBG often supports eligible community development, public facilities, infrastructure, housing, and neighborhood improvements. It can be a relevant path for this kind of project, but the route depends on where the work is located.";
      var cdbgObjective = " Every CDBG project must meet a national objective: benefit low- and moderate-income people, prevent or eliminate slums or blight, or meet an urgent need.";
      var cdbgState = colorado
        ? "the State of Colorado (DOLA) runs the program for smaller non-entitlement cities (under 50,000 residents, unless they are principal cities of a metropolitan area) and counties (under 200,000 residents)"
        : "your state runs the program for smaller non-entitlement communities";
      var cdbgConsider = "HUD does not fund nonprofits, businesses, or individuals directly; CDBG reaches projects through local governments. Larger cities and urban counties receive CDBG directly from HUD as entitlement communities, and " + cdbgState + ". Nonprofits generally apply to, or are sponsored by, their city or county." + cdbgObjective + " There is no single match requirement for every CDBG project. This is not a determination of eligibility; confirm with the administering community or the State.";
      if (metro) {
        cdbgConsider = "In most of the Denver metro area, CDBG comes through a city or urban-county entitlement program (for example Denver, Aurora, Arvada, Lakewood, Thornton, Westminster, Boulder, Broomfield, and Adams, Arapahoe, and Jefferson counties). DOLA’s State CDBG program excludes those jurisdictions, so confirm which program serves your location. Nonprofits typically apply to, or are sponsored by, the entitlement city or county." + cdbgObjective + " This is not a determination of eligibility.";
      }
      if (org === "church") {
        cdbgConsider += " Faith-based organizations can take part on the same basis as other organizations, but federal funds cannot pay for a sanctuary, chapel, or other space used as the principal place of worship, or for religious activities.";
      }
      if (isGov(org)) {
        cdbgConsider += " CDBG generally cannot pay for buildings used for the general conduct of government (such as a city hall) or for routine operating and maintenance costs.";
      }
      var cdbgTitle = "CDBG";
      if (org === "tribal") {
        cdbgTitle = "CDBG / Indian CDBG (ICDBG)";
        cdbgWhy = "Tribes generally do not apply through the State or entitlement CDBG programs. HUD’s separate Indian Community Development Block Grant (ICDBG) program makes direct grants to eligible tribes for housing, community facilities, and economic development, principally for low- and moderate-income people.";
        cdbgConsider = "ICDBG single-purpose grants are awarded competitively through an annual HUD Notice of Funding Opportunity, administered by HUD’s Office of Native American Programs. Confirm current availability and requirements with HUD. This is not a determination of eligibility.";
      } else if (cdbgForProfit && org === "small_business") {
        cdbgWhy = "CDBG is not available directly to businesses, but HUD allows local governments to use it to assist profit-motivated businesses with economic development and job creation or retention, and some cities and counties run microenterprise, facade, or small-business programs this way.";
        cdbgConsider = "These programs are run by the city or county (or the State in non-entitlement areas), usually require creating or keeping jobs for low- and moderate-income people or serving a low-income area, and vary by community. Ask your local community development office. This is not a determination of eligibility.";
      } else if (cdbgForProfit) {
        cdbgWhy = "CDBG is not available directly to property owners, but local governments can use it for owner-occupied housing rehabilitation for income-qualified households and for rehabilitating historic properties, whether publicly or privately owned.";
        cdbgConsider = "These are local programs with their own income limits and applications; Colorado’s Division of Housing funds owner-occupied rehabilitation only through local governments. Confirm with your city or county. This is not a determination of eligibility.";
      }
      pathways.push({
        id: "cdbg",
        title: cdbgTitle,
        fit: "possible",
        why: cdbgWhy,
        considerations: cdbgConsider
      });
    }

    if ((cfApplicant || cfMaybeApplicant) && (ruralYes || ruralUnsure)) {
      var usdaWhy = "USDA Rural Development Community Facilities can help eligible public bodies, community-based nonprofits, and federally recognized tribes purchase, construct, or improve essential community facilities in qualifying rural areas.";
      var usdaConsider = "For the direct loan and grant program, eligible areas generally include cities, villages, townships, and towns — including federally recognized tribal lands — with no more than 20,000 residents, based on the latest U.S. Census. The facility must provide an essential community service and does not include private, commercial, or business undertakings. USDA Rural Development can confirm a specific location. Applicants generally must be unable to finance the project from their own resources or through commercial credit at reasonable rates.";
      var usdaFit = (ruralYes && cfApplicant) ? "likely" : "possible";
      if (org === "church") {
        usdaConsider += " Faith-based organizations can be eligible on the same basis as other applicants, typically through a community-based nonprofit corporation, but USDA funds cannot pay for a sanctuary, chapel, or other principal place of worship or for religious activities, and the facility must be open to and serve the wider community.";
      } else if (org === "other") {
        usdaConsider += " Eligibility depends on whether your organization is a public body, a community-based nonprofit, or a federally recognized tribe.";
      }
      if (ruralUnsure && metro) {
        usdaConsider += " Most Denver-metro communities are above the population limit and will not qualify, though a few smaller or outlying places may still be eligible.";
        usdaFit = "possible";
      } else if (ruralYes && metro) {
        usdaConsider += " Even in the Front Range, a few smaller or outlying places may qualify; most Denver-metro communities are above the limit, so USDA should confirm the specific location.";
        usdaFit = "possible";
      }
      pathways.push({
        id: "usda",
        title: "USDA Rural Development Community Facilities",
        fit: usdaFit,
        why: usdaWhy,
        considerations: usdaConsider
      });
    }

    if (isCharitable(org) || org === "tribal" || org === "other") {
      var foundationConsider = "Each funder sets its own eligibility rules, timelines, and match expectations. These grants are competitive, and a clear project scope, budget, and description of community benefit will help. I can help you think through how to get those materials ready.";
      if (org === "church") {
        foundationConsider += " Some foundations do not fund religious organizations at all, and many fund only community programs or facilities open to everyone rather than worship space, so check each funder’s guidelines.";
      } else if (org === "community") {
        foundationConsider += " Most foundations require 501(c)(3) status or a fiscal sponsor; if your group is not a registered nonprofit, a fiscal sponsor is the usual route.";
      } else if (org === "tribal") {
        foundationConsider += " Many funders accept grants to tribal governments, but some prefer a 501(c)(3) partner, so check each funder’s guidelines.";
      } else if (org === "other") {
        foundationConsider += " Eligibility depends on your organization’s legal status (501(c)(3) nonprofit, government, or other).";
      }
      pathways.push({
        id: "foundation",
        title: "Foundation & private grants",
        fit: (org === "nonprofit" || org === "community") ? "likely" : "possible",
        why: "Foundation and private grants are not limited to rural areas and can be a practical path for nonprofits, churches, and other charitable projects when the work aligns with a funder’s priorities.",
        considerations: foundationConsider
      });
    } else if (isGov(org)) {
      pathways.push({
        id: "foundation",
        title: "Foundation & private grants",
        fit: "possible",
        why: "Some foundations support public or community-benefit projects in partnership with a local government, though many funders focus first on nonprofit applicants.",
        considerations: "Eligibility and priorities vary widely by funder. Confirm current guidelines with any foundation you consider."
      });
    }

    var bigBudget = a.budget === "1_5m" || a.budget === "over_5m";
    var smallBudget = a.budget === "under_50k";
    var hasRes = function (k) { return a.resources.indexOf(k) !== -1; };
    var reservesNote = hasRes("reserves") ? " You mentioned reserves or savings, which a lender will usually look at for a down payment or to cover part of the cost, and which can also count toward a grant match." : "";
    var conventionalTitle = "Conventional / community lender financing";
    if (org === "small_business" || (org === "private_owner" && a.propertyType === "commercial_occupied")) {
      var sbaConsider = "SBA borrowers generally must operate for profit, meet applicable size standards, and show the ability to repay. SBA financing is generally not an option for nonprofit organizations, and landlords or investors who do not occupy the property themselves are generally ineligible. Conventional financing through a bank or credit union may also be available, subject to underwriting." + reservesNote;
      if (bigBudget) sbaConsider += " For a project of $1 million or more involving owner-occupied real estate or major equipment, it’s worth asking a lender about the SBA 504 program (a bank loan paired with a Certified Development Company loan) as well as 7(a).";
      pathways.push({
        id: "sba",
        title: "Private / SBA / conventional financing",
        fit: (org === "small_business" || hasRes("loans")) ? "likely" : "possible",
        why: org === "small_business"
          ? "SBA-backed and conventional loans are generally available to eligible for-profit small businesses for facilities, construction, and related improvements. These are loans, not grants."
          : "Because your own business occupies the commercial property, SBA-backed or conventional financing may be worth discussing with a lender. These are loans, not grants.",
        considerations: sbaConsider
      });
    } else if (org === "private_owner") {
      var ownerWhy;
      if (a.propertyType === "residential") {
        ownerWhy = "SBA loans are for operating businesses, so they generally aren’t an option for a home. A bank, credit union, or home-equity loan may be, and some cities and counties run home-repair programs for income-qualified owners (see the local programs, if any are listed).";
      } else if (a.propertyType === "commercial_leased") {
        ownerWhy = "SBA generally does not lend to landlords or investors who don’t occupy the property themselves, so a conventional commercial loan from a bank or credit union is the more realistic path. These are loans, not grants.";
      } else {
        ownerWhy = "A bank, credit union, or community development lender may be the most realistic path. If the property is commercial and your own business occupies it, SBA-backed financing may also be worth asking about. These are loans, not grants.";
      }
      pathways.push({
        id: "sba",
        title: conventionalTitle,
        fit: hasRes("loans") ? "likely" : "possible",
        why: ownerWhy,
        considerations: "A lender will look at your income, credit, the property’s value, and the ability to repay. Confirm terms directly with lenders." + reservesNote
      });
    } else if (isCharitable(org) || org === "hoa" || org === "other") {
      var lenderConsider = "SBA financing is generally not an option for nonprofit organizations. A lender will look at your budget, reserves, donation or assessment income, and collateral, and a loan is sometimes paired with a capital campaign or grants. Confirm terms directly with lenders." + reservesNote;
      if (bigBudget && org !== "hoa") lenderConsider += " At $1 million or more, many organizations combine a loan with a capital campaign and grants. In qualifying rural areas, USDA Community Facilities direct loans may also be worth asking about.";
      pathways.push({
        id: "sba",
        title: org === "other" ? "Private / SBA / conventional financing" : conventionalTitle,
        fit: hasRes("loans") && org !== "other" ? "likely" : "possible",
        why: org === "other"
          ? "If your organization is an operating for-profit business, SBA-backed or conventional financing may apply; otherwise a conventional loan from a bank, credit union, or community development lender may still be worth discussing. These are loans, not grants."
          : "Banks, credit unions, and community development lenders make facility loans to nonprofits, churches, and HOAs, subject to underwriting and the ability to repay. (SBA loans are generally not available to these organizations.) These are loans, not grants." + (hasRes("loans") ? " You mentioned capacity to take on a loan, which makes this worth a closer look." : ""),
        considerations: lenderConsider
      });
    }

    if (isCharitable(org)) {
      pathways.push({
        id: "campaign",
        title: "Capital campaigns / community fundraising",
        fit: "likely",
        why: "Donations are not limited by rural or urban location. For many churches and nonprofits, a capital campaign — sometimes combined with grants or other sources — is a realistic way to fund a facility project or to build the matching funds a grant program may require.",
        considerations: "A campaign does not have a standard match requirement of its own, but it does take a clear project story, a realistic budget, and time. If you also pursue grants, some programs will want to see committed contributions." + (hasRes("fundraising") ? " You mentioned fundraising or donations already in place, which is a strong foundation for a campaign." : "")
      });
    }

    if (org === "other") {
      pathways.push({
        id: "campaign",
        title: "Capital campaigns / community fundraising",
        fit: hasRes("fundraising") ? "likely" : "possible",
        why: "If your organization is a nonprofit, church, or community group, a capital campaign — sometimes combined with grants or other sources — can be a realistic way to fund a facility project or to build the matching funds a grant program may require.",
        considerations: "A campaign takes a clear project story, a realistic budget, and time. If you also pursue grants, some programs will want to see committed contributions."
      });
    }

    var readyMsgs = [];
    if (a.match === "no") {
      readyMsgs.push("Because matching funds are not in place yet, it may help to look at fundraising, reserves, or a capital campaign alongside any grant research. Many programs require a cash match or other committed funds.");
    }
    if (a.stage === "conceptual" || a.budgetReady === "no") {
      readyMsgs.push("Most funding applications need a clearly defined project and a realistic budget, even at a preliminary level. Getting those pieces in place is often the most useful next step.");
    }
    if (readyMsgs.length) {
      var readyFirst = (a.budgetReady === "no" && a.match === "no") || a.stage === "conceptual";
      pathways.push({
        id: "other",
        title: readyFirst ? "Start here: getting funding-ready" : "Other considerations",
        fit: "next",
        pinned: readyFirst,
        why: readyMsgs.join(" "),
        considerations: "I can help you think through a practical order of work — clarifying the project, developing a budget, and identifying which paths are worth a closer look — before you spend time on an application."
      });
    }

    var already = {};
    pathways.forEach(function (p) { already[p.id] = true; });

    var noneConsiderations = "This is based on the answers you provided, not a formal eligibility decision. Please confirm with the program if you think it may still apply, or talk with me and I can help you think through other options.";

    function addIfMissing(id, title, why) {
      if (already[id]) return;
      already[id] = true;
      pathways.push({
        id: id,
        title: title,
        fit: "none",
        why: why,
        considerations: noneConsiderations
      });
    }

    var orgDescribed = orgPhrase(org);

    addIfMissing(
      "cdbg",
      "CDBG",
      "CDBG generally supports community development projects through local governments and eligible nonprofits; you indicated " + orgDescribed + "."
    );

    var usdaWhy;
    var usdaGuarantee = " (USDA’s separate Community Facilities loan-guarantee program, in which a commercial lender makes the loan, is described by USDA as available in areas of up to 50,000 residents, so it is worth asking USDA Rural Development if you are considering a loan.)";
    if (ruralNo && !cfApplicant && !cfMaybeApplicant) {
      usdaWhy = "USDA Community Facilities generally serves public bodies, community-based nonprofits, and federally recognized tribes in rural areas of 20,000 residents or fewer. You indicated " + orgDescribed + " in a larger community." + usdaGuarantee;
    } else if (ruralNo) {
      usdaWhy = "USDA’s Community Facilities direct loan and grant program generally serves rural areas of 20,000 residents or fewer; you indicated the project is in a larger community." + usdaGuarantee;
    } else if (!cfApplicant) {
      usdaWhy = "USDA Community Facilities is generally for public bodies, community-based nonprofits, and federally recognized tribes; you indicated " + orgDescribed + ".";
    } else {
      usdaWhy = "Based on your answers, USDA Community Facilities does not appear to meet this program’s basic requirements.";
    }
    addIfMissing("usda", "USDA Rural Development Community Facilities", usdaWhy);

    addIfMissing(
      "state",
      "State grants & programs",
      "Based on your answers, state grant programs do not appear to be a strong starting point for this project."
    );

    addIfMissing(
      "local",
      "Local government programs",
      "Based on your answers, local city or county programs do not appear to be a strong starting point for this project."
    );

    addIfMissing(
      "foundation",
      "Foundation & private grants",
      "Private foundations generally make grants to 501(c)(3) public charities and governments. Grants to for-profit businesses, HOAs, and similar groups require extra IRS “expenditure responsibility” steps, so most funders do not make them; you indicated " + orgDescribed + ". Partnering with an eligible nonprofit or a fiscal sponsor may open this door."
    );

    addIfMissing(
      "sba",
      "Private / SBA / conventional financing",
      "SBA loans are for eligible small businesses; you indicated " + orgDescribed + "."
    );

    addIfMissing(
      "campaign",
      "Capital campaigns / community fundraising",
      "A capital campaign is typically a fundraising path for nonprofits, churches, and community organizations; you indicated " + orgDescribed + "."
    );

    var federalWhy;
    if (!publicLike && !communityLike) {
      federalWhy = "The federal programs I most often review, such as CDBG and USDA Community Facilities, are generally for public, nonprofit, tribal, or similar applicants; you indicated " + orgDescribed + ". Those programs also tend to support community facilities, infrastructure, housing, and related improvements, which may not line up with the project purpose you selected.";
    } else if (!publicLike) {
      federalWhy = "The federal programs I most often review, such as CDBG and USDA Community Facilities, are generally for public, nonprofit, tribal, or similar applicants; you indicated " + orgDescribed + ".";
    } else if (!communityLike) {
      federalWhy = "The federal programs I most often review, such as CDBG and USDA Community Facilities, tend to support community facilities, infrastructure, housing, and related improvements. Based on the project purpose you selected, they do not appear to be a strong starting point.";
    } else {
      federalWhy = "Based on your answers, the federal grant programs I most often review do not appear to be a strong starting point.";
    }
    if (cdbgForProfit) {
      federalWhy = "Federal grant programs generally do not fund businesses or private owners directly. Where federal money is available (see CDBG above), it reaches projects through a local government program; you indicated " + orgDescribed + ".";
    }
    addIfMissing("federal", "Federal grants", federalWhy);

    var rank = { likely: 0, possible: 1, none: 2 };
    var named = frontRangePrograms(a, { gov: isGov(org), metro: metro });
    pathways.forEach(function (p) {
      var list = named[p.id];
      if (!list || !list.length) return;
      p.programs = list;
      // A card is never shown as weaker than the best named program inside it.
      if (rank[list[0].fit] < rank[p.fit]) p.fit = list[0].fit;
    });
    function find(id) {
      for (var i = 0; i < pathways.length; i++) if (pathways[i].id === id) return pathways[i];
      return null;
    }
    function addNote(p, key, text) {
      if (!p) return;
      p[key] = (p[key] ? p[key] + " " : "") + text;
    }

    // The state card is not shown as Possible when every named state program inside it is ruled out.
    var stateCard = find("state");
    if (stateCard && stateCard.fit === "possible" && stateCard.programs && stateCard.programs.length &&
        stateCard.programs.every(function (q) { return q.fit === "none"; })) {
      stateCard.fit = "none";
      stateCard.why = "Based on your answers, the Colorado state programs I checked (listed below) don’t appear to fit this applicant type or location.";
      stateCard.considerations = noneConsiderations;
    }

    // Optional answers (sponsor, site control, income served, 501(c)(3)) adjust the reasons lightly.
    var cdbgCard = find("cdbg");
    var usdaCard = find("usda");
    var localCard = find("local");
    var foundationCard = find("foundation");
    var sponsorAsked = asksSponsor(org) && a.sponsor;
    if (cdbgCard && cdbgCard.fit !== "none") {
      if (sponsorAsked && a.sponsor === "yes") addNote(cdbgCard, "considerations", "You mentioned a local government is willing to sponsor or partner, which is usually the key first step for a CDBG request.");
      if (sponsorAsked && a.sponsor === "no" && org !== "tribal") addNote(cdbgCard, "considerations", "Because CDBG reaches most applicants through a local government, finding a sponsor or partner would be an early step.");
      if (a.lmi === "yes") addNote(cdbgCard, "why", "You indicated the project mostly serves people with low or moderate incomes, which lines up with CDBG’s main national objective.");
      if (a.lmi === "no") addNote(cdbgCard, "considerations", "Since the project may not mostly serve low- and moderate-income people, it would need to meet another national objective, which is less common.");
      if (smallBudget) addNote(cdbgCard, "considerations", "For a project under $50,000, keep in mind that federal funds bring requirements such as environmental review and, for construction, federal labor standards, which can be a lot of paperwork for a small project.");
      if (cdbgCard.fit === "possible" && a.lmi === "yes" && (isGov(org) || a.sponsor === "yes") && org !== "tribal" && !cdbgForProfit) cdbgCard.fit = "likely";
    }
    if (usdaCard && usdaCard.fit !== "none") {
      if (a.lmi === "yes") addNote(usdaCard, "considerations", "USDA’s grant share is higher in smaller, lower-income communities (based on the service area’s median household income), so the income profile you described may help.");
      if (ruralUnsure) addNote(usdaCard, "why", "Because you weren’t sure about the population, it’s worth checking USDA’s eligibility map for the exact address.");
      usdaCard.links = [{ label: "USDA Rural Development eligibility map", url: USDA_MAP_URL }];
    }
    if (localCard && localCard.fit !== "none") {
      if (sponsorAsked && a.sponsor === "yes") addNote(localCard, "considerations", "Since a local government may sponsor or partner, it’s worth asking them early which of their programs and funding cycles fit.");
      if (smallBudget) addNote(localCard, "why", "For a project under $50,000, smaller local grants (city or county neighborhood and community grants, or a community foundation) are often a better fit than large state or federal programs.");
    }
    if (a.site === "lease") {
      ["cdbg", "usda", "state", "local"].forEach(function (id) {
        var c = find(id);
        if (c && c.fit !== "none") addNote(c, "considerations", "Because you lease the property, capital programs will usually ask about site control — ownership or a long-term lease, plus the owner’s written consent — so it’s worth checking your lease terms early.");
      });
    }
    if (foundationCard && foundationCard.fit !== "none" && asksC3(org)) {
      if (a.c3 === "neither") {
        if (org === "church") {
          addNote(foundationCard, "considerations", "Churches are generally treated as tax-exempt without applying to the IRS, but some funders ask for a 501(c)(3) determination letter or work through a fiscal sponsor, so check each funder’s requirements.");
        } else {
          addNote(foundationCard, "considerations", "Because your organization isn’t a 501(c)(3) and doesn’t have a fiscal sponsor yet, finding a fiscal sponsor is usually the first step; most foundations require one or the other.");
          if (foundationCard.fit === "likely") foundationCard.fit = "possible";
        }
      } else if (a.c3 === "fiscal") {
        addNote(foundationCard, "considerations", "With a fiscal sponsor, many foundations can consider your request through that sponsor.");
      }
    }
    if (hasRes("other_funding")) {
      var campaignCard = find("campaign");
      addNote(campaignCard && campaignCard.fit !== "none" ? campaignCard : find("other"), "considerations", "Other committed funding can often count toward a grant match, so keep a record of those commitments.");
    }

    // Fundraising already in place moves the campaign to the top of the Good matches.
    var campaignLead = find("campaign");
    if (campaignLead && campaignLead.fit === "likely" && hasRes("fundraising")) campaignLead.lead = true;

    // For a church, private funders lead the government options within the same tier.
    var churchFoundation = org === "church" ? find("foundation") : null;
    if (churchFoundation) churchFoundation.tierLead = true;

    var order = { likely: 1, next: 1.5, possible: 2, none: 3 };
    pathways.forEach(function (p, i) { p._i = i; });
    pathways.sort(function (x, y) {
      var rx = x.pinned ? 0 : x.lead ? 0.5 : (order.hasOwnProperty(x.fit) ? order[x.fit] : 4) - (x.tierLead ? 0.1 : 0);
      var ry = y.pinned ? 0 : y.lead ? 0.5 : (order.hasOwnProperty(y.fit) ? order[y.fit] : 4) - (y.tierLead ? 0.1 : 0);
      return rx - ry || x._i - y._i;
    });
    pathways.forEach(function (p) { delete p._i; delete p.lead; delete p.tierLead; });
    return pathways;
  }

  function optionalRows(a) {
    var rows = [];
    if (a.org === "private_owner" && a.propertyType) rows.push(["Property type", PROPERTY_LABELS[a.propertyType] || a.propertyType]);
    if (asksSponsor(a.org) && a.sponsor) rows.push(["Local government sponsor or partner", YES_NO_LABELS[a.sponsor] || a.sponsor]);
    if (a.site) rows.push(["Own or lease", SITE_LABELS[a.site] || a.site]);
    if (a.lmi) rows.push(["Mostly serves low- and moderate-income people", YES_NO_LABELS[a.lmi] || a.lmi]);
    if (asksC3(a.org) && a.c3) rows.push(["501(c)(3) or fiscal sponsor", C3_LABELS[a.c3] || a.c3]);
    return rows;
  }

  function fitLabel(fit) {
    if (fit === "next") return "Next step";
    if (fit === "likely") return "Good match";
    if (fit === "possible") return "Possible match";
    if (fit === "none") return "Doesn't qualify";
    return "Doesn't qualify";
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderResults(a, pathways) {
    var date = new Date().toLocaleDateString("en-US", {
      timeZone: "America/Denver",
      year: "numeric",
      month: "long",
      day: "numeric"
    });
    var ruralNote = "";
    if (a.rural === "no") {
      ruralNote = "<p class=\"assess-results-note\">Because the project is in a community of more than about 20,000 people, USDA Rural Development Community Facilities is generally not a fit. Eligible areas for the direct loan and grant program typically have populations of 20,000 or fewer (USDA describes a separate loan-guarantee program, in which a commercial lender makes the loan, for areas of up to 50,000). Most Denver-metro communities are above those limits; a few smaller or outlying places may still qualify, and USDA can confirm a specific location.</p>";
    } else if (a.rural === "not_sure") {
      ruralNote = "<p class=\"assess-results-note\">You weren’t sure about the community’s population, so I haven’t ruled out USDA Rural Development. It’s worth checking the exact address on <a href=\"" + USDA_MAP_URL + "\" target=\"_blank\" rel=\"noopener\">USDA’s eligibility map</a> (choose Community Facilities).</p>";
    }

    // One honest summary when nothing comes back as a Good match.
    var limitedHtml = "";
    var anyGood = pathways.some(function (p) { return p.fit === "likely"; });
    if (!anyGood) {
      var sbaOk = a.org === "small_business" || (a.org === "private_owner" && a.propertyType === "commercial_occupied");
      var talks = [
        "<li><strong>Your city or county.</strong> Ask whether they run a program for this kind of project, or would sponsor or partner on one.</li>",
        "<li><strong>A bank, credit union, or community lender" + (sbaOk ? " (including an SBA lender)" : "") + ".</strong> Ask what financing could look like for the size of the project.</li>"
      ];
      if (a.org !== "municipality" && a.org !== "tribal") {
        talks.push("<li><strong>A nonprofit partner or fiscal sponsor.</strong> If the project serves the wider community, a partner can sometimes open doors to grants you can’t apply for directly.</li>");
      }
      talks.push("<li><strong>Me.</strong> I’m happy to talk through what you’re trying to do and which of these conversations to start with. The first call is free.</li>");
      limitedHtml =
        "<div class=\"assess-limited\" role=\"note\">" +
          "<p><strong>Limited options — here’s the conversation to have.</strong> Based on your answers, none of the paths below is a strong match right now. That’s common for " + escapeHtml(orgPhrase(a.org)) + ", because most grant programs are built for local governments and nonprofits. A few conversations are usually more useful than more research:</p>" +
          "<ul>" + talks.join("") + "</ul>" +
        "</div>";
    }

    var NEXT_BY_STAGE = {
      conceptual: "Write a short description of the project and the need it meets, and get a rough cost range. That’s usually the first thing funders and lenders ask for.",
      planning: "Firm up the scope, a preliminary budget, and who the applicant will be (including any local government partner), then note the application deadlines for the paths below.",
      planned: "Check upcoming deadlines and match requirements for the paths below, and gather what applications usually ask for: cost estimates, plans, and proof of ownership or site control.",
      ready: "Many grant programs won’t pay for work that starts before an award, so confirm timing with each program before construction begins. A loan or a campaign may fit a ready-to-build schedule better."
    };
    var nextHtml = NEXT_BY_STAGE[a.stage]
      ? "<p class=\"assess-next-line\"><strong>What to do next (" + escapeHtml((STAGE_LABELS[a.stage] || "").toLowerCase()) + "):</strong> " + escapeHtml(NEXT_BY_STAGE[a.stage]) + "</p>"
      : "";

    var answerRows = [
      ["Organization type", ORG_LABELS[a.org] || a.org],
      ["Project purpose", joinLabels(a.purposes, PURPOSE_LABELS) || "Not provided"],
      ["Location", locationLine(a)],
      ["Community size", RURAL_LABELS[a.rural] || a.rural],
      ["Estimated budget", BUDGET_LABELS[a.budget] || a.budget],
      ["Project stage", STAGE_LABELS[a.stage] || a.stage],
      ["Matching funds", MATCH_LABELS[a.match] || a.match],
      ["Established budget", BUDGET_READY_LABELS[a.budgetReady] || a.budgetReady],
      ["Other resources", a.resources.length ? joinLabels(a.resources, RESOURCE_LABELS) : "None selected"]
    ];
    if (hasPurpose(a, "historic") && a.historicStatus) {
      answerRows.splice(2, 0, ["Historic status", HISTORIC_LABELS[a.historicStatus] || a.historicStatus]);
    }
    optionalRows(a).forEach(function (row) { answerRows.push(row); });

    var answersHtml = answerRows.map(function (row) {
      return "<div class=\"assess-answer\"><dt>" + escapeHtml(row[0]) + "</dt><dd>" + escapeHtml(row[1]) + "</dd></div>";
    }).join("");

    var cards = pathways.map(function (p) {
      var whyHeading = p.fit === "none" ? "Why it may not fit." : "Why it may fit.";
      var programsHtml = "";
      if (p.programs && p.programs.length) {
        programsHtml =
          "<div class=\"assess-programs\">" +
            "<p class=\"assess-programs-title\"><strong>Named programs to look at.</strong> Who can apply comes from each program’s official page; please confirm current rules and dates there.</p>" +
            "<ul class=\"assess-program-list\">" +
            p.programs.map(function (q) {
              return (
                "<li class=\"assess-program\">" +
                  "<span class=\"assess-pfit assess-fit--" + escapeHtml(q.fit) + "\">" + escapeHtml(fitLabel(q.fit)) + "</span> " +
                  "<a href=\"" + escapeHtml(q.url) + "\" target=\"_blank\" rel=\"noopener\">" + escapeHtml(q.name) + "</a>" +
                  "<span class=\"assess-program-agency\"> · " + escapeHtml(q.agency) + "</span>" +
                  "<span class=\"assess-program-who\">" + escapeHtml(q.who) + "</span>" +
                  "<span class=\"assess-program-status\">" + escapeHtml(q.status) + "</span>" +
                "</li>"
              );
            }).join("") +
            "</ul>" +
          "</div>";
      }
      return (
        "<article class=\"assess-result-card" + (programsHtml || p.pinned ? " assess-result-card--wide" : "") + (p.fit === "next" ? " assess-result-card--next" : "") + "\">" +
          "<p class=\"assess-fit assess-fit--" + escapeHtml(p.fit) + "\">" + escapeHtml(fitLabel(p.fit)) + "</p>" +
          "<h3>" + escapeHtml(p.title) + "</h3>" +
          "<p><strong>" + whyHeading + "</strong> " + escapeHtml(p.why) + "</p>" +
          "<p><strong>Eligibility considerations.</strong> " + escapeHtml(p.considerations) + "</p>" +
          (p.links && p.links.length
            ? "<p class=\"assess-program-links\"><strong>Helpful link.</strong> " + p.links.map(function (l) {
                return "<a href=\"" + escapeHtml(l.url) + "\" target=\"_blank\" rel=\"noopener\">" + escapeHtml(l.label) + "</a>";
              }).join(" · ") + "</p>"
            : "") +
          programsHtml +
        "</article>"
      );
    }).join("");

    results.innerHTML =
      "<div class=\"assess-results-inner\">" +
        "<header class=\"assess-results-head\">" +
          "<p class=\"eyebrow\">Your results</p>" +
          "<h2 class=\"assess-results-title\" id=\"assess-results-title\" tabindex=\"-1\">Funding paths that may be worth a closer look</h2>" +
          "<p class=\"assess-disclaimer\" role=\"note\"><strong>This is a preliminary starting point, not a determination of eligibility or a guarantee of funding.</strong> Program rules, deadlines, and match percentages change. Please confirm current requirements with each program. I can help you think through next steps, but I do not award funding or make eligibility decisions for any program.</p>" +
          "<div class=\"assess-legend\">" +
            "<p><strong>How to read these results:</strong></p>" +
            "<ul>" +
              "<li><strong>Good match</strong> means your answers line up well with who this kind of funding usually supports. It is a strong place to start looking.</li>" +
              "<li><strong>Possible match</strong> means it could work depending on the details, so it is worth a closer look.</li>" +
              "<li><strong>Next step</strong> is practical groundwork that will make any of these paths easier.</li>" +
              "<li><strong>Doesn't qualify</strong> means, based on your answers, your project does not appear to meet this program's basic requirements.</li>" +
            "</ul>" +
          "</div>" +
          ruralNote +
          nextHtml +
          limitedHtml +
        "</header>" +
        "<div class=\"assess-result-grid\">" + cards + "</div>" +
        "<section class=\"assess-summary\" aria-labelledby=\"assess-summary-title\">" +
          "<h3 id=\"assess-summary-title\">Your answers</h3>" +
          "<p class=\"assess-print-meta\">Samuel Christopher Consulting · samuelchristopher.com · " + escapeHtml(date) + "</p>" +
          "<dl class=\"assess-answers\">" + answersHtml + "</dl>" +
          "<p class=\"assess-unused-note\">Most of these answers shape the results above. A few details — such as a mid-range budget amount or a budget that’s still in development — don’t change the results; I use them only for my follow-up conversation with you.</p>" +
        "</section>" +
        "<div class=\"assess-results-actions no-print\">" +
          "<button type=\"button\" class=\"btn btn-gold\" id=\"assess-print\">Print / Save as PDF</button>" +
          "<a class=\"btn btn-gold\" href=\"contact.html\">Talk with me about these results</a>" +
          "<button type=\"button\" class=\"btn btn-outline-navy\" id=\"assess-restart\">Start over</button>" +
        "</div>" +
        "<p class=\"assess-follow-note no-print\">If you'd like help thinking through these options, I'm happy to talk. The first call is free. You can also read more in the <a href=\"funding-guide.html\">Funding Guide</a>.</p>" +
        "<p class=\"assess-privacy-note no-print\">Your answers are sent to me so I can understand the kinds of projects people are exploring. <a href=\"privacy.html\">See Privacy Policy</a>.</p>" +
      "</div>";

    results.hidden = false;
    form.hidden = true;
    var progressWrap = document.getElementById("assess-progress");
    if (progressWrap) progressWrap.hidden = true;
    setLive("Your assessment results are ready.");
    var title = document.getElementById("assess-results-title");
    if (title) title.focus();

    var printBtn = document.getElementById("assess-print");
    if (printBtn) {
      printBtn.addEventListener("click", function () { window.print(); });
    }
    var restart = document.getElementById("assess-restart");
    if (restart) {
      restart.addEventListener("click", function () {
        form.reset();
        notified = false;
        lastAnswers = null;
        lastPathways = null;
        toggleConditionals();
        showError("");
        showPanel(1);
        window.scrollTo(0, 0);
      });
    }
  }

  function notify(a, pathways) {
    if (notified) return;
    notified = true;
    if (a.honey) return;

    var followUp = !!(a.email && a.consent);
    var data = new FormData();
    data.append("_subject", followUp
      ? "Funding assessment completed (follow-up OK) — samuelchristopher.com"
      : "Funding assessment completed — samuelchristopher.com");
    data.append("_template", "table");
    data.append("_captcha", "false");
    data.append("_honey", a.honey || "");
    data.append("organization_type", ORG_LABELS[a.org] || a.org);
    data.append("project_purpose", joinLabels(a.purposes, PURPOSE_LABELS) || "");
    data.append("location", locationLine(a));
    data.append("state", a.state || "");
    data.append("county", a.county || "");
    data.append("city", a.city || "");
    data.append("community_size", RURAL_LABELS[a.rural] || a.rural);
    data.append("estimated_budget", BUDGET_LABELS[a.budget] || a.budget);
    data.append("project_stage", STAGE_LABELS[a.stage] || a.stage);
    data.append("matching_funds", MATCH_LABELS[a.match] || a.match);
    data.append("established_budget", BUDGET_READY_LABELS[a.budgetReady] || a.budgetReady);
    data.append("other_resources", a.resources.length ? joinLabels(a.resources, RESOURCE_LABELS) : "None selected");
    if (hasPurpose(a, "historic") && a.historicStatus) {
      data.append("historic_status", HISTORIC_LABELS[a.historicStatus] || a.historicStatus);
    }
    optionalRows(a).forEach(function (row) {
      data.append(row[0].toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""), row[1]);
    });
    data.append("matched_funding_categories", pathways.map(function (p) {
      return p.title + " (" + fitLabel(p.fit) + ")";
    }).join("; "));
    var namedPrograms = [];
    pathways.forEach(function (p) {
      (p.programs || []).forEach(function (q) { namedPrograms.push(q.name + " (" + fitLabel(q.fit) + ")"); });
    });
    if (namedPrograms.length) data.append("named_programs", namedPrograms.join("; "));
    data.append("follow_up_consent", followUp ? "Yes" : "No");
    if (followUp) {
      if (a.name) data.append("name", a.name);
      data.append("email", a.email);
    }

    fetch(AJAX_URL, {
      method: "POST",
      headers: { Accept: "application/json" },
      body: data
    }).catch(function () { /* Results stay visible whether or not the notice sends. */ });
  }

  form.addEventListener("change", toggleConditionals);
  toggleConditionals();
  showPanel(1);

  form.addEventListener("click", function (event) {
    var next = event.target.closest("[data-assess-next]");
    var back = event.target.closest("[data-assess-back]");
    if (next) {
      event.preventDefault();
      var err = validateStep(current);
      if (err) {
        showError(err);
        return;
      }
      showError("");
      if (current < TOTAL_STEPS) {
        showPanel(current + 1);
      } else {
        var answers = getAnswers();
        var pathways = evaluate(answers);
        lastAnswers = answers;
        lastPathways = pathways;
        renderResults(answers, pathways);
        notify(answers, pathways);
        window.scrollTo(0, 0);
      }
    }
    if (back) {
      event.preventDefault();
      showError("");
      if (current > 1) showPanel(current - 1);
    }
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
  });
})();
