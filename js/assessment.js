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
      who: "Political subdivisions (municipalities, counties, school districts, special districts) and state agencies; nonprofits and private businesses are not eligible.",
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
      who: "Cities, towns, and counties in non-entitlement areas; they may apply on behalf of nonprofits. Projects must be in a 51% low- and moderate-income area or serve at least 51% low- and moderate-income beneficiaries.",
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
      purposes: ["housing"], where: function () { return true; },
      fit: function () { return "possible"; }
    },
    {
      id: "dola-redi", card: "state",
      name: "Rural Economic Development Initiative (REDI)", agency: "DOLA, Division of Local Government",
      url: "https://dlg.colorado.gov/rural-economic-development-initiative",
      who: "Rural municipal and county governments, which can pass funds through to some partners.",
      purposes: null, where: function (a, c) { return c.gov && a.rural === "yes"; },
      fit: function () { return "possible"; }
    },
    {
      id: "dola-mainstreet", card: "state",
      name: "Colorado Main Street Program", agency: "DOLA, Division of Local Government",
      url: "https://dlg.colorado.gov/main-street",
      who: "Communities working on downtown revitalization, usually through the local government; offers technical assistance and some funding.",
      purposes: ["building", "site", "historic", "community_facility"], where: function (a, c) { return c.gov; },
      fit: function () { return "possible"; }
    },
    {
      id: "goco-ci", card: "state",
      name: "GOCO Community Impact", agency: "Great Outdoors Colorado",
      url: "https://www.goco.org/grants/programs/community-impact",
      who: "Colorado cities, towns, and counties; Title 32 special districts; land conservation organizations; open-space political subdivisions; and Colorado Parks and Wildlife.",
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
      who: "The same eligible applicants as GOCO Community Impact; for buying land in fee simple with public access.",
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
      purposes: WATER, where: function () { return true; },
      fit: function () { return "possible"; }
    },
    {
      id: "cwcb-wsrf", card: "state",
      name: "Water Supply Reserve Fund (WSRF)", agency: "Colorado Water Conservation Board",
      url: "https://cwcb.colorado.gov/funding/water-supply-reserve-fund-grants",
      who: "Governmental and private applicants (including nonprofits and individuals); requests need approval from the local basin roundtable first.",
      purposes: WATER, where: function () { return true; },
      fit: function () { return "possible"; }
    },
    {
      id: "cwcb-loan", card: "state",
      name: "Water Project Loan Program", agency: "Colorado Water Conservation Board",
      url: "https://cwcb.colorado.gov/water-project-loan-program",
      who: "Public or private entities that can contract with the State; eligible uses include flood control projects. A loan, not a grant.",
      purposes: WATER, where: function () { return true; },
      fit: function () { return "possible"; }
    },
    {
      id: "cdphe-srf", card: "state",
      name: "State Revolving Fund (water, wastewater, stormwater)", agency: "CDPHE / Colorado Water Resources & Power Development Authority",
      url: "https://cdphe.colorado.gov/state-revolving-fund-information",
      who: "Publicly owned water, wastewater, and stormwater systems (and private nonprofit drinking water systems); projects must first be on the annual eligibility survey.",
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
      purposes: ["stormwater", "drainage"], where: function () { return true; },
      fit: function () { return "possible"; }
    },
    {
      id: "cdphe-small", card: "state",
      name: "Small Communities Water and Wastewater Grants", agency: "CDPHE, Water Quality Control Division",
      url: "https://cdphe.colorado.gov/water-quality/funding-grants-and-loans/water-quality-grants",
      who: "Communities of 5,000 people or fewer: local governments, counties for unincorporated areas, and nonprofit water systems.",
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
      purposes: ["housing", "community_facility"], where: function (a) { return countyIs(a, "Denver") || cityIn(a, ["denver"]); },
      fit: function () { return "possible"; }
    },
    {
      id: "den-crn", card: "local",
      name: "Climate Resilient Neighborhoods Mini Grants", agency: "City and County of Denver, Office of Climate Action, Sustainability & Resiliency",
      url: "https://denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Climate-Action-Sustainability-and-Resiliency/Take-Action/Nonprofit/Neighborhood-Grant",
      who: "501(c)(3)s or groups with a fiscal sponsor, neighborhood organizations, and tribal or Indigenous entities; up to $50,000.",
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
      purposes: ["building", "historic", "site", "accessibility"], where: function (a) { return (countyIs(a, "Denver") || cityIn(a, ["denver"])) && orgIn(a.org, ["small_business", "private_owner"]); },
      fit: function () { return "possible"; }
    },
    {
      id: "den-build", card: "local",
      name: "BUILD Denver small-business loans", agency: "Denver Economic Development & Opportunity with Colorado Enterprise Fund",
      url: "https://www.denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Economic-Development-Opportunity/Business-Support/Fund-and-Finance-Your-Business",
      who: "Denver small businesses; loans up to $350,000 at a subsidized rate (4.99% when announced).",
      purposes: null, where: function (a) { return (countyIs(a, "Denver") || cityIn(a, ["denver"])) && a.org === "small_business"; },
      fit: function () { return "possible"; }
    },

    // ---------------- Jefferson County / Golden / Lakewood / Arvada ----------------
    {
      id: "jeffco-cdbg", card: "local",
      name: "Jefferson County CDBG (Urban County)", agency: "Jefferson County Community Development",
      url: "https://www.jeffco.us/2662/Grants-Programs",
      who: "Used only in Edgewater, Golden, Lakeside, Morrison, Wheat Ridge, and unincorporated Jefferson County, mainly for housing.",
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
      purposes: ["housing"], where: function (a) { return countyIs(a, "Jefferson"); },
      fit: function () { return "possible"; }
    },
    {
      id: "golden-tc", card: "local",
      name: "Golden Thriving Communities Grants", agency: "City of Golden",
      url: "https://www.cityofgolden.gov/government/grants/index.php",
      who: "501(c)(3) or other tax-exempt organizations whose primary service population includes Golden residents; Tier 1 up to $10,000, Tier 2 up to $1,500.",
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
      purposes: ["building", "site", "historic", "accessibility", "other"], where: function (a) { return cityIn(a, ["golden"]) && orgIn(a.org, ["small_business", "private_owner"]); },
      fit: function () { return "possible"; }
    },
    {
      id: "lakewood-cgp", card: "local",
      name: "Lakewood Community Grant Program", agency: "City of Lakewood with the Lakewood Legacy Foundation",
      url: "https://www.lakewoodco.gov/Local-Government/Departments/City-Managers-Office/Community-Grant-Program",
      who: "501(c)(3) Colorado nonprofits based in Jefferson County, three or more years old, serving Lakewood residents; requests of $5,000 or less recommended.",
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
      purposes: FACILITY.concat(["housing"]), where: function (a) { return cityIn(a, ["lakewood"]); },
      fit: function () { return "possible"; }
    },
    {
      id: "arvada-cdbg", card: "local",
      name: "Arvada CDBG and Human Services Funding", agency: "City of Arvada, Housing Preservation and Resources",
      url: "https://www.arvadaco.gov/418/Human-Services-and-Community-Development",
      who: "501(c)(3) or 509(a) nonprofits whose projects mainly serve low- and moderate-income Arvada residents; covers housing, public facilities, and public services.",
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
      purposes: ["housing"], where: function (a) { return countyIs(a, "Adams"); },
      fit: function () { return "possible"; }
    },
    {
      id: "adams-os", card: "local",
      name: "Adams County Open Space Grants", agency: "Adams County Parks, Open Space & Cultural Arts",
      url: "https://adamscountyco.gov/our-county/parks-open-space-cultural-arts/trails-open-space/sales-tax/adams-county-open-space-grant-application-active-use/",
      who: "Qualified jurisdictions (Adams County, its sales-tax cities, and park districts) apply; other governments and nonprofits may apply with a qualified jurisdiction’s sponsorship. HOAs are not eligible.",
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
      purposes: null, where: function (a) { return cityIn(a, ["thornton"]); },
      fit: function () { return "possible"; }
    },
    {
      id: "westminster-cdbg", card: "local",
      name: "Westminster CDBG and HOME", agency: "City of Westminster, Economic Development",
      url: "https://www.westminsterco.gov/804/Community-Development-Block-Grant-CDBG",
      who: "City CDBG and HOME funds for low- and moderate-income residents and neighborhoods; the CDBG team keeps an email list for updates.",
      purposes: null, where: function (a) { return cityIn(a, ["westminster"]); },
      fit: function () { return "possible"; }
    },
    {
      id: "c3-cdbg", card: "local",
      name: "Commerce City CDBG", agency: "City of Commerce City, Community Development",
      url: "https://www.c3gov.com/Residents/Resident-Programs-and-Resources/Community-Development-Block-Grant-CDBG",
      who: "Normally takes nonprofit applications for activities that benefit low- and moderate-income residents.",
      inactive: true,
      purposes: null, where: function (a) { return cityIn(a, ["commerce city"]); },
      fit: function () { return "possible"; }
    },
    {
      id: "aurora-nig", card: "local",
      name: "Aurora Neighborhood Improvement Grant Program", agency: "City of Aurora, Housing and Community Services",
      url: "https://www.auroragov.org/UserFiles/Servers/Server_1881137/File/Departments/Community%20Engagement/Proof-2_Neighborhood_Improvement_Grant_Program_HCS_Booklet_8.5x11.pdf",
      who: "HOAs and registered neighborhood organizations led by residents; up to $5,000 per project, and top-scoring projects cover at least 50% with match or sweat equity.",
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
      purposes: ["recreation"], where: function (a) { return countyIs(a, "Arapahoe"); },
      fit: function () { return "possible"; }
    },
    {
      id: "centennial-cg", card: "local",
      name: "Centennial Community Grant Programs", agency: "City of Centennial",
      url: "https://centennialco.gov/Government/City-Projects-and-Initiatives/Community-Grant-Program",
      who: "Residents, HOAs, and community organizations in Centennial; Large Community Improvement grants up to $10,000 and Neighborhood Engagement grants up to $500 per event.",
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
      purposes: null, where: function (a) { return cityIn(a, ["castle rock"]); },
      fit: function () { return "possible"; }
    },

    // ---------------- Boulder County / Boulder / Longmont / Broomfield ----------------
    {
      id: "boulder-wc", card: "local",
      name: "Boulder County Worthy Cause capital funding", agency: "Boulder County",
      url: "https://bouldercounty.gov/government/your-taxes-at-work/worthy-cause-sales-tax/",
      who: "Nonprofit human service agencies and housing authorities serving Boulder County, for capital projects such as facility improvements, purchase, construction, or debt reduction.",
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
      purposes: ["housing", "community_facility", "building", "accessibility"], where: function (a) { return cityIn(a, ["boulder"]); },
      fit: function () { return "possible"; }
    },
    {
      id: "longmont", card: "local",
      name: "Longmont Affordable Housing Fund (plus CDBG and HOME when offered)", agency: "City of Longmont, Housing and Community Investment",
      url: "https://longmontcolorado.gov/housing-and-community-investment/grant-funding-information/",
      who: "Affordable housing projects in Longmont; CDBG and HOME were not open for 2026 applications.",
      purposes: ["housing"], where: function (a) { return cityIn(a, ["longmont"]); },
      fit: function () { return "possible"; }
    },
    {
      id: "broomfield-np", card: "local",
      name: "Broomfield Nonprofit Grants Program", agency: "City and County of Broomfield with the Broomfield Community Foundation",
      url: "https://www.broomfield.org/2990/Nonprofit-Grants-and-Management",
      who: "Nonprofits only, serving Broomfield with human services missions; a pre-qualification form is required.",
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
      purposes: null, where: function (a, c) { return cityIn(a, ["loveland"]) && !c.gov; },
      fit: function () { return "possible"; }
    },

    // ---------------- Weld County / Greeley ----------------
    {
      id: "weld-cdbg", card: "local",
      name: "Weld County CDBG (Urban County)", agency: "Weld County Community Development",
      url: "https://www.weld.gov/Government/County-Programs/Community-Development/Who-can-apply",
      who: "Only Weld County and its participating towns and cities apply (Greeley has its own program); past awards include water lines, drainage and street work, ADA ramps, and senior centers.",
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

  var CITY_UNDER_20K = {"aguilar": 1, "akron": 1, "alamosa": 1, "alma": 1, "antonito": 1, "arriba": 1, "aspen": 1, "ault": 1, "avon": 1, "basalt": 1, "bayfield": 1, "bennett": 1, "berthoud": 1, "bethune": 1, "black hawk": 1, "blanca": 1, "blue river": 1, "bonanza": 1, "boone": 1, "bow mar": 1, "branson": 1, "breckenridge": 1, "brookside": 1, "brush": 1, "buena vista": 1, "burlington": 1, "calhan": 1, "campo": 1, "canon city": 1, "carbonate": 1, "carbondale": 1, "castle pines": 1, "ca\u00f1on city": 1, "cedaredge": 1, "center": 1, "central city": 1, "cheraw": 1, "cherry hills village": 1, "cheyenne wells": 1, "coal creek": 1, "cokedale": 1, "collbran": 1, "columbine valley": 1, "cortez": 1, "craig": 1, "crawford": 1, "crested butte": 1, "crestone": 1, "cripple creek": 1, "crook": 1, "crowley": 1, "dacono": 1, "de beque": 1, "deer trail": 1, "del norte": 1, "delta": 1, "dillon": 1, "dinosaur": 1, "dolores": 1, "eagle": 1, "eaton": 1, "eckley": 1, "edgewater": 1, "elizabeth": 1, "empire": 1, "estes park": 1, "fairplay": 1, "federal heights": 1, "firestone": 1, "flagler": 1, "fleming": 1, "florence": 1, "fort lupton": 1, "fort morgan": 1, "fowler": 1, "foxfield": 1, "fraser": 1, "frederick": 1, "frisco": 1, "fruita": 1, "garden city": 1, "genoa": 1, "georgetown": 1, "gilcrest": 1, "glendale": 1, "glenwood springs": 1, "granada": 1, "granby": 1, "grand lake": 1, "green mountain falls": 1, "greenwood village": 1, "grover": 1, "gunnison": 1, "gypsum": 1, "haswell": 1, "haxtun": 1, "hayden": 1, "hillrose": 1, "holly": 1, "holyoke": 1, "hooper": 1, "hotchkiss": 1, "hudson": 1, "hugo": 1, "idaho springs": 1, "ignacio": 1, "iliff": 1, "jamestown": 1, "johnstown": 1, "julesburg": 1, "keenesburg": 1, "kersey": 1, "keystone": 1, "kim": 1, "kit carson": 1, "kremmling": 1, "la jara": 1, "la junta": 1, "la veta": 1, "lakeside": 1, "lamar": 1, "larkspur": 1, "lasalle": 1, "leadville": 1, "limon": 1, "lochbuie": 1, "log lane village": 1, "lone tree": 1, "lyons": 1, "manassa": 1, "mancos": 1, "manitou springs": 1, "manzanola": 1, "marble": 1, "mead": 1, "merino": 1, "milliken": 1, "minturn": 1, "moffat": 1, "monte vista": 1, "montezuma": 1, "monument": 1, "morrison": 1, "mount crested butte": 1, "mountain view": 1, "mountain village": 1, "naturita": 1, "nederland": 1, "new castle": 1, "norwood": 1, "nucla": 1, "nunn": 1, "oak creek": 1, "olathe": 1, "olney springs": 1, "ophir": 1, "orchard city": 1, "otis": 1, "ouray": 1, "ovid": 1, "pagosa springs": 1, "palisade": 1, "palmer lake": 1, "paoli": 1, "paonia": 1, "parachute": 1, "peetz": 1, "pierce": 1, "pitkin": 1, "platteville": 1, "poncha springs": 1, "pritchett": 1, "ramah": 1, "rangely": 1, "raymer": 1, "red cliff": 1, "rico": 1, "ridgway": 1, "rifle": 1, "rockvale": 1, "rocky ford": 1, "romeo": 1, "rye": 1, "saguache": 1, "salida": 1, "sanford": 1, "sawpit": 1, "sedgwick": 1, "seibert": 1, "severance": 1, "sheridan": 1, "sheridan lake": 1, "silt": 1, "silver cliff": 1, "silver plume": 1, "silverthorne": 1, "simla": 1, "snowmass village": 1, "south fork": 1, "springfield": 1, "starkville": 1, "steamboat springs": 1, "sterling": 1, "stratton": 1, "sugar city": 1, "superior": 1, "swink": 1, "telluride": 1, "timnath": 1, "trinidad": 1, "two buttes": 1, "vail": 1, "victor": 1, "vilas": 1, "vona": 1, "walsenburg": 1, "walsh": 1, "ward": 1, "wellington": 1, "westcliffe": 1, "wiggins": 1, "wiley": 1, "williamsburg": 1, "winter park": 1, "woodland park": 1, "wray": 1, "yampa": 1, "yuma": 1};
  var CITY_OVER_20K = {"arvada": 1, "aurora": 1, "boulder": 1, "brighton": 1, "broomfield": 1, "castle rock": 1, "centennial": 1, "colorado springs": 1, "commerce city": 1, "denver": 1, "englewood": 1, "erie": 1, "evans": 1, "fort collins": 1, "fountain": 1, "golden": 1, "grand junction": 1, "greeley": 1, "highlands ranch": 1, "lafayette": 1, "lakewood": 1, "littleton": 1, "longmont": 1, "louisville": 1, "loveland": 1, "northglenn": 1, "parker": 1, "pueblo": 1, "thornton": 1, "westminster": 1, "wheat ridge": 1, "windsor": 1};

  // ---------------------------------------------------------------------------
  // Program maintenance data. Every named program above has an entry here.
  //   verified: month I last checked the official page.
  //   cycle: annual | twice | recurring | rolling | one-time | ongoing | unknown
  //   dates: posted dates [{ label, date: "YYYY-MM-DD" or "YYYY-MM" }]; past dates
  //          are never shown as upcoming (the page says to check for the next cycle).
  //   yearly: dates the official page says repeat every year ("MM-DD"), so the
  //          next one can be computed.
  //   avail: open | closed | inactive | unconfirmed | limited | ongoing
  //   note: date-free status text.  applies: "gov" when only public bodies apply.
  //   partner: how a partner could change the picture.  cdbg: HUD CDBG route.
  // ---------------------------------------------------------------------------
  var VERIFIED = "December 2026";
  var PROGRAM_META = {
    "dola-eiaf": { cycle: "recurring", applies: "gov", dates: [{ label: "Cycle 27-03 applications due", date: "2026-12-02" }], avail: "closed",
      note: "DOLA posts EIAF cycles through the year. In cycle 27-03, Tier I was up to $200,000 and Tier II $200,001–$750,000; DOLA’s guidelines call for a 1:1 minimum local match.",
      partner: "A town, county, or special district could apply only for its own public project; DOLA says local governments may not pass EIAF funds through to nonprofits or businesses.",
      links: [{ label: "DOLA EIAF eligibility rules", url: "https://dlg.colorado.gov/eiaf-grant-application-eligibility" }] },
    "dola-cdbg": { cycle: "annual", applies: "gov", cdbg: true, avail: "upcoming",
      noteUntil: "2027-08-31",
      note: "DOLA says the next Construction grant application is in late spring or early summer 2027 (maximum $600,000; a completed environmental review and construction-ready plans are required). The design and engineering (DEEC) cycle is closed for 2026.",
      partner: "A non-entitlement city, town, or county could apply on your behalf if the project benefits mostly low- and moderate-income people." },
    "doh-cdbg": { cycle: "unknown", applies: "gov", cdbg: true, avail: "unconfirmed",
      partner: "Your city or county would apply, and can include nonprofits, developers, or housing authorities." },
    "dola-redi": { cycle: "recurring", applies: "gov", dates: [{ label: "Next cycle opens", date: "2027-03-01", opens: true }], avail: "upcoming",
      note: "DOLA defines rural as a county under 50,000 people or a municipality under 25,000 that isn’t next to a municipality over 25,000; projects must create or retain jobs." },
    "dola-mainstreet": { cycle: "ongoing", applies: "gov", avail: "unconfirmed",
      note: "Mainly technical assistance for designated Main Street communities; the page doesn’t list an open grant round." },
    "goco-ci": { cycle: "twice", applies: "gov", dates: [{ label: "Concept papers due", date: "2027-01-21" }, { label: "Invited applications due", date: "2027-03-11" }], avail: "open",
      note: "$100,000–$2 million per project. GOCO recommends contacting a regional officer at least six months before the concept paper deadline.",
      partner: "A city, town, county, Title 32 special district, or land conservation organization could apply for an eligible public outdoor project, with you as a partner." },
    "goco-land": { cycle: "twice", applies: "gov", dates: [{ label: "Concept papers due", date: "2027-01-21" }, { label: "Invited applications due", date: "2027-03-11" }], avail: "open",
      note: "Generally up to $3 million; fee-simple purchases with public access (conservation easements in limited cases). Urgent acquisitions are accepted any time.",
      partner: "A local government, special district, or land conservation organization would need to be the buyer and applicant." },
    "cwcb-wpg": { cycle: "twice", yearly: ["07-01", "12-01"], avail: "open",
      note: "Projects must fit a Water Plan category, such as Watershed Health & Recreation; CWCB can’t reimburse costs incurred before a grant agreement is signed.",
      partner: "If your organization isn’t a governmental entity or a nonprofit corporation, a district, county, or watershed group could lead." },
    "cwcb-wsrf": { cycle: "recurring", yearly: ["02-01", "04-01", "06-01", "08-01", "10-01", "12-01"], avail: "open",
      note: "Requests must be approved by a basin roundtable before applying; the program focuses on water supply needs." },
    "cwcb-loan": { cycle: "rolling", avail: "open",
      note: "Requests under $30 million are accepted year-round; CWCB recommends a minimum loan request of $100,000." },
    "cdphe-srf": { cycle: "annual", applies: "gov", dates: [{ label: "Eligibility survey for the 2028 list opens", date: "2027-05-01", opens: true }], avail: "upcoming",
      partner: "If the problem involves a public stormwater system, the city, county, or district that owns it would be the applicant." },
    "cdphe-wq": { cycle: "unknown", avail: "unconfirmed", note: "Offered through periodic requests for applications." },
    "cdphe-small": { cycle: "unknown", applies: "gov", avail: "unconfirmed", note: "CDPHE lists no anticipated request-for-applications date." },
    "shf": { cycle: "recurring", dates: [{ label: "Letter of intent due", date: "2026-09-17" }, { label: "Application due", date: "2026-10-01" }], avail: "closed",
      note: "Mini grants up to $50,000; general grants $50,001–$250,000. Costs incurred before a signed award aren’t eligible." },
    "cdot-tap": { cycle: "one-time", applies: "gov", dates: [{ label: "Mandatory letter of interest due", date: "2026-12-15" }, { label: "Invited applications due", date: "2027-02-19" }], avail: "open",
      note: "This is the FY27–FY29 call; only applicants who submitted the mandatory letter of interest are invited to apply. Infrastructure grants are $250,000–$2 million, with at least a 20% match unless a waiver applies.",
      partner: "A city, town, or county could apply for a trail, sidewalk, or similar transportation project, with you as a partner." },
    "chf": { cycle: "recurring", dates: [{ label: "Deadline", date: "2027-02-15" }, { label: "Deadline", date: "2027-06-15" }, { label: "Deadline", date: "2027-10-15" }], avail: "open",
      partner: "A 501(c)(3) partner or fiscal sponsor could apply for a project that is open to the community." },
    "mhfd": { cycle: "annual", applies: "gov", avail: "ongoing", note: "Projects are added through MHFD’s annual five-year capital plan with local governments.",
      partner: "If this is a regional drainage problem, your city or county is the one to raise it with MHFD." },
    "den-host": { cycle: "unknown", cdbg: true, avail: "unconfirmed", noteUntil: "2027-12-31", note: "HOST posts its upcoming 2027 solicitations on this page." },
    "den-crn": { cycle: "annual", avail: "closed", note: "The 2026 round is closed. Grants are up to $50,000." },
    "den-facade": { cycle: "unknown", avail: "closed", note: "Currently closed." },
    "den-build": { cycle: "unknown", avail: "unconfirmed", note: "Applications opened June 1, 2026." },
    "jeffco-cdbg": { cycle: "annual", cdbg: true, avail: "unconfirmed",
      partner: "Jefferson County runs the program; ask the county’s Community Development staff whether your project could be a county or partner project." },
    "jeffco-home": { cycle: "rolling", avail: "open" },
    "golden-tc": { cycle: "annual", avail: "open", noteUntil: "2027-12-31", note: "The 2027 program was accepting applications when I checked." },
    "golden-biz": { cycle: "annual", avail: "unconfirmed", note: "Each program has its own application window." },
    "lakewood-cgp": { cycle: "annual", yearly: ["02-01", "03-31"], yearlyLabels: ["Applications open", "Applications close"], avail: "upcoming" },
    "lakewood-cdbg": { cycle: "unknown", cdbg: true, avail: "unconfirmed", note: "Ask the city’s CDBG program manager about the next cycle." },
    "arvada-cdbg": { cycle: "annual", cdbg: true, avail: "unconfirmed", note: "Annual request for applications." },
    "adams-cdbg": { cycle: "unknown", cdbg: true, applies: "gov", avail: "unconfirmed",
      partner: "Only the Urban County governments apply; ask your town or Adams County whether they would carry the project." },
    "adams-home": { cycle: "unknown", avail: "unconfirmed" },
    "adams-os": { cycle: "recurring", dates: [{ label: "Fall 2026 round due", date: "2026-07-31" }], avail: "closed" },
    "thornton-cdbg": { cycle: "unknown", cdbg: true, avail: "unconfirmed" },
    "westminster-cdbg": { cycle: "unknown", cdbg: true, avail: "unconfirmed" },
    "c3-cdbg": { cycle: "unknown", cdbg: true, avail: "inactive" },
    "aurora-nig": { cycle: "annual", dates: [{ label: "2026 deadline", date: "2026-04-17" }], avail: "closed" },
    "arapahoe-cdbg": { cycle: "annual", cdbg: true, dates: [{ label: "2026 applications due", date: "2026-03-13" }], avail: "closed" },
    "arapahoe-os": { cycle: "unknown", avail: "unconfirmed" },
    "centennial-cg": { cycle: "annual", dates: [{ label: "2026 Large Community Improvement round due", date: "2026-04-01" }], avail: "limited",
      note: "Neighborhood Engagement grants stay open until funds run out." },
    "castlerock-cdbg": { cycle: "annual", cdbg: true, applies: "gov", avail: "limited", note: "About $294,709 for October 2026–September 2027, used for senior services and Town facility accessibility." },
    "boulder-wc": { cycle: "annual", dates: [{ label: "2027 round due", date: "2026-08-05" }], avail: "closed" },
    "boulder-city": { cycle: "unknown", cdbg: true, avail: "limited", note: "The city says local funding for 2026–2027 is largely committed; contact housing staff first." },
    "longmont": { cycle: "annual", cdbg: true, dates: [{ label: "2026 round due", date: "2026-04-27" }], avail: "closed", note: "CDBG and HOME were not open for 2026." },
    "broomfield-np": { cycle: "annual", dates: [{ label: "Pre-qualification reopens", date: "2027-08", opens: true }], avail: "closed" },
    "fc-cp": { cycle: "annual", cdbg: true, dates: [{ label: "2027 applications open", date: "2027-01", opens: true }], avail: "upcoming" },
    "loveland-cdbg": { cycle: "annual", cdbg: true, dates: [{ label: "2026 pre-application due", date: "2026-03-12" }], avail: "closed", note: "Annual cycle with a pre-application early in the year." },
    "weld-cdbg": { cycle: "annual", cdbg: true, dates: [{ label: "Last round due", date: "2025-12-31" }], avail: "unconfirmed" },
    "greeley-nig": { cycle: "annual", dates: [{ label: "2026 window closed", date: "2026-04-15" }], avail: "closed" },
    "epc-cdbg": { cycle: "annual", cdbg: true, dates: [{ label: "2027 applications open", date: "2027-01-04", opens: true }, { label: "2027 applications due", date: "2027-02-02" }], avail: "upcoming",
      note: "First-time applicants must meet with staff first." },
    "cos-cdbg": { cycle: "unknown", cdbg: true, avail: "inactive", note: "The city says no funding is available for competitive grants right now." },
    "pueblo-cdbg": { cycle: "annual", cdbg: true, dates: [{ label: "2027 funding applications due", date: "2026-12-15" }], avail: "open" }
  };

  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function todayISO() {
    var parts = new Date().toLocaleDateString("en-CA", { timeZone: "America/Denver" });
    return /^\d{4}-\d{2}-\d{2}$/.test(parts) ? parts : new Date().toISOString().slice(0, 10);
  }
  function fmtDate(iso) {
    var p = iso.split("-");
    if (p.length === 2) return MONTHS[Number(p[1]) - 1] + " " + p[0];
    return MONTHS[Number(p[1]) - 1] + " " + Number(p[2]) + ", " + p[0];
  }
  // A month-only date ("2027-08") counts as current until the month ends.
  function notPast(iso, today) {
    if (iso.length === 7) return iso >= today.slice(0, 7);
    return iso >= today;
  }
  var CYCLE_TEXT = {
    annual: "Usually runs once a year.",
    twice: "Two cycles a year.",
    recurring: "Runs in recurring cycles.",
    rolling: "Accepts applications on a rolling basis.",
    "one-time": "A one-time call for this funding period; it may not repeat on the same schedule.",
    ongoing: "Ongoing program.",
    unknown: "The application schedule isn’t posted."
  };
  function programTiming(meta, today) {
    today = today || todayISO();
    var lines = [];
    var upcoming = [];
    var dates = (meta.dates || []).slice();
    (meta.yearly || []).forEach(function (md, i) {
      var y = Number(today.slice(0, 4));
      var d = y + "-" + md;
      if (d < today) d = (y + 1) + "-" + md;
      dates.push({ label: (meta.yearlyLabels && meta.yearlyLabels[i]) || "Deadline", date: d });
    });
    dates.forEach(function (d) { if (notPast(d.date, today)) upcoming.push(d); });
    upcoming.sort(function (x, y) { return x.date < y.date ? -1 : 1; });
    if (upcoming.length) {
      lines.push(upcoming.slice(0, 2).map(function (d) { return d.label + ": " + fmtDate(d.date); }).join(" · "));
    } else if (dates.length) {
      lines.push("The last posted deadline has passed. Check for the next cycle.");
    }
    if (meta.avail === "inactive") lines.push("Not accepting applications right now.");
    if (meta.avail === "unconfirmed") lines.push("Current availability couldn’t be confirmed.");
    if (meta.note && !(meta.noteUntil && today > meta.noteUntil)) lines.push(meta.note);
    else if (meta.note && !dates.length) lines.push("Check for the next cycle.");
    lines.push(CYCLE_TEXT[meta.cycle] || CYCLE_TEXT.unknown);
    return { lines: lines, upcoming: upcoming, verified: meta.verified || VERIFIED };
  }

  // ---------------------------------------------------------------------------
  // Results model. evaluate() returns { entries, size, advice } where each entry
  // is one opportunity: { id, title, scope, fit, route, basis, why, how, points,
  // url, linkLabel, links, program, partner, rank }.
  //   fit: likely (Good match) | possible (Possible match) | unlikely | none
  //   route: direct | local | partner   basis (for unlikely/none): applicant | project | location
  // Sections: A = likely, B = possible, C = unlikely or none.
  // ---------------------------------------------------------------------------
  var SMALL_COUNTIES = {
    "Hinsdale": 1, "San Juan": 1, "Mineral": 1, "Jackson": 1, "Kiowa": 1, "Cheyenne": 1, "Sedgwick": 1, "Dolores": 1,
    "Baca": 1, "Costilla": 1, "Phillips": 1, "Washington": 1, "Ouray": 1, "Custer": 1, "Lincoln": 1, "Crowley": 1,
    "Bent": 1, "Gilpin": 1, "Rio Blanco": 1, "Saguache": 1, "Huerfano": 1, "Kit Carson": 1, "Conejos": 1, "Lake": 1,
    "San Miguel": 1, "Clear Creek": 1, "Yuma": 1, "Rio Grande": 1, "Prowers": 1, "Moffat": 1, "Archuleta": 1,
    "Las Animas": 1, "Grand": 1, "Pitkin": 1, "Alamosa": 1, "Gunnison": 1, "Otero": 1, "Park": 1
  };
  var USDA_CF_URL = "https://www.rd.usda.gov/programs-services/community-facilities/community-facilities-direct-loan-grant-program";
  var HUD_CDBG_URL = "https://www.hud.gov/program_offices/comm_planning/cdbg";
  var ICDBG_URL = "https://www.hud.gov/program_offices/public_indian_housing/ih/grants/icdbg";
  var SBA_URL = "https://www.sba.gov/funding-programs/loans";
  var GUIDE_LOCAL_URL = "funding-guide.html#front-range";
  var DEFAULT_HOW = "Read the official page, then contact the program staff to confirm the project fits before preparing an application.";
  var CDBG_TEST = "Serving mostly low- and moderate-income people helps, but it isn’t enough on its own: the activity itself must be CDBG-eligible and meet a national objective.";

  var PURPOSE_WORDS = {
    community_facility: "community facility", infrastructure: "infrastructure", drainage: "drainage",
    stormwater: "stormwater", building: "building", accessibility: "accessibility", site: "site",
    recreation: "recreation", historic: "historic preservation", housing: "housing", other: ""
  };
  function listJoin(items) {
    items = items.filter(Boolean);
    if (items.length <= 1) return items.join("");
    if (items.length === 2) return items[0] + " and " + items[1];
    return items.slice(0, -1).join(", ") + ", and " + items[items.length - 1];
  }
  function purposeWords(a) {
    var seen = {};
    return a.purposes.map(function (p) { return PURPOSE_WORDS[p]; }).filter(function (w) {
      if (!w || seen[w]) return false;
      seen[w] = true;
      return true;
    });
  }
  function projectPhrase(a) {
    var words = purposeWords(a);
    return words.length ? listJoin(words) : "community";
  }
  function projectTitle(a) {
    var words = purposeWords(a);
    if (!words.length) return "Community improvement project";
    var phrase = listJoin(words);
    var noun = (hasPurpose(a, "housing") || hasPurpose(a, "historic")) ? " project" : " improvements";
    var communityOrg = a.org === "hoa" || a.org === "community" || a.org === "municipality" || a.org === "nonprofit" || a.org === "tribal";
    var text = (communityOrg && words[0] !== "community facility" ? "community " : "") + phrase + noun;
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  function displayCity(a) {
    var c = normCity(a);
    if (!c || c === "unincorporated") return "";
    return String(a.city).trim();
  }
  function placeName(a) {
    var city = displayCity(a);
    if (city) return city;
    if (normCity(a) === "unincorporated" && a.county && a.county !== "Not sure") return "unincorporated " + a.county + " County";
    if (a.county && a.county !== "Not sure") return a.county + (isCO(a) ? " County" : "");
    return "your area";
  }
  function locationGlance(a) {
    var parts = [];
    var city = displayCity(a);
    var county = a.county && a.county !== "Not sure" ? a.county + (isCO(a) ? " County" : "") : "";
    if (city) parts.push(city);
    else if (normCity(a) === "unincorporated") parts.push("Unincorporated area");
    if (county) parts.push(county);
    parts.push(isCO(a) ? "CO" : (a.state || ""));
    return parts.filter(Boolean).join(", ") || "Not provided";
  }
  function budgetPhrase(a) {
    var map = {
      under_50k: "a project under $50,000", "50_150k": "a $50,000–$150,000 project", "150_500k": "a $150,000–$500,000 project",
      "500k_1m": "a $500,000–$1 million project", "1_5m": "a $1–5 million project", over_5m: "a project of $5 million or more"
    };
    return map[a.budget] || "";
  }

  // Community size for USDA: never use the county's population as the town's.
  // A county under 20,000 people in total means every community in it is too;
  // a known town is checked against 2020 Census counts; otherwise the answer stands.
  function communitySize(a) {
    var c = normCity(a);
    var cityUnknown = !c || c === "unincorporated";
    var out = { value: a.rural === "yes" ? "yes" : a.rural === "no" ? "no" : "unsure", basis: "answer", conflict: false, cityUnknown: cityUnknown };
    if (isCO(a) && SMALL_COUNTIES[a.county]) {
      out.basis = "county";
      out.conflict = a.rural === "no";
      out.value = "yes";
    } else if (isCO(a) && !cityUnknown && CITY_OVER_20K[c]) {
      out.basis = "city";
      out.conflict = a.rural === "yes";
      out.value = "no";
    } else if (isCO(a) && !cityUnknown && CITY_UNDER_20K[c]) {
      out.basis = "city";
      out.conflict = a.rural === "no";
      out.value = "yes";
    }
    return out;
  }

  function evaluate(a) {
    var entries = [];
    var org = a.org;
    var gov = isGov(org);
    var metro = likelyMetro(a);
    var colorado = isCO(a);
    var size = communitySize(a);
    var P = projectPhrase(a);
    var B = budgetPhrase(a);
    var place = placeName(a);
    var orgText = orgPhrase(org);
    var small = a.budget === "under_50k";
    var big = a.budget === "1_5m" || a.budget === "over_5m";
    var water = hasPurpose(a, "drainage") || hasPurpose(a, "stormwater");
    var cdbgForProfit = org === "small_business" || (org === "private_owner" && (hasPurpose(a, "housing") || hasPurpose(a, "historic")));
    var charitable = isCharitable(org);
    var uninc = normCity(a) === "unincorporated";

    function add(e) {
      e.points = (e.points || []).filter(Boolean);
      entries.push(e);
      return e;
    }

    // ---------------- Local government grants and partnerships ----------------
    var localFit = (gov || org === "hoa" || (metro && charitable && org !== "church")) ? "likely" : "possible";
    var fundingKinds = [];
    if (water) fundingKinds.push("stormwater or drainage");
    if (hasPurpose(a, "recreation")) fundingKinds.push("parks and trails");
    if (hasPurpose(a, "housing")) fundingKinds.push("housing");
    if (hasPurpose(a, "historic")) fundingKinds.push("historic preservation");
    fundingKinds.push(org === "small_business" || org === "private_owner" ? "business or property improvement" : "neighborhood improvement or community development");
    var localWhy = "Your project involves " + P + " improvements" + (place !== "your area" ? " in " + place : "") + ". Local governments may have " + listJoin(fundingKinds) + " funding available, or may be willing to sponsor an application to a larger state or federal program.";
    if (gov) localWhy = "As " + orgText + ", your own capital budget, county or regional partners, and intergovernmental agreements are often the first place to look for " + P + " improvements, and they can supply the local match many state programs require.";
    if (small) localWhy += " For " + B + ", a small local grant or partnership is often a better fit than large state or federal programs, which can carry heavy paperwork.";
    add({
      id: "local", rank: 1,
      title: gov ? "County, regional, and local partnerships" : "Local government grants and partnerships",
      scope: (colorado ? "Colorado · " : "") + "Local funding",
      fit: localFit, route: gov ? "direct" : "local",
      why: localWhy,
      how: gov
        ? "Talk with your county and any regional partners (for example a flood district, council of governments, or parks district) about shared funding or match."
        : uninc
          ? "Because the project is in an unincorporated area, " + (a.county && a.county !== "Not sure" ? a.county + " County" : "the county") + " is your local government. Ask its community development or public works staff whether they offer grants or could sponsor an application."
          : "Contact " + (displayCity(a) && a.county && a.county !== "Not sure" ? displayCity(a) + " or " + a.county + " County" : "your city or county") + " to find out whether they offer grants for this kind of project or could sponsor an application for a larger funding program.",
      points: [
        "Funding availability varies by jurisdiction.",
        "Some programs require public access or demonstrated community benefit.",
        org === "hoa" ? "An HOA may not qualify as a direct applicant for every program, so ask about partnership options." :
          org === "church" ? "Public programs generally can’t pay for worship space, so they fit community-use spaces or programs better than a sanctuary." :
          (!gov && charitable) ? "Nonprofits often work through an eligible local government rather than applying on their own." : "",
        a.sponsor === "yes" && !gov ? "You mentioned a local government may be willing to sponsor or partner, which is a strong start." : ""
      ],
      url: colorado ? GUIDE_LOCAL_URL : "", linkLabel: "See Front Range programs in my Funding Guide", internal: true
    });

    // ---------------- Named Colorado programs ----------------
    var named = colorado ? frontRangePrograms(a, { gov: gov, metro: metro }) : { state: [], local: [], foundation: [] };
    var anyCdbgNamed = false;
    ["state", "local", "foundation"].forEach(function (card, ci) {
      named[card].forEach(function (q, qi) {
        var m = PROGRAM_META[q.id] || { cycle: "unknown", avail: "unconfirmed" };
        var e = {
          id: q.id, rank: 10 + ci * 100 + qi, program: q, meta: m,
          title: q.name,
          scope: card === "state" ? "Colorado · State program" : card === "foundation" ? "Colorado · Private foundation" : (a.county && a.county !== "Not sure" ? a.county + " County · Local program" : "Local program"),
          fit: q.fit, route: "direct", basis: "",
          why: "", how: DEFAULT_HOW,
          points: ["Who can apply: " + q.who],
          url: q.url, linkLabel: "View official program page", links: m.links || [],
          partner: m.partner || ""
        };
        if (m.cdbg) anyCdbgNamed = true;
        adjustProgram(e, a, m, { gov: gov, org: org, small: small, water: water, B: B, P: P, place: place, cdbgForProfit: cdbgForProfit, hasLocalCdbg: named.local.some(function (x) { return PROGRAM_META[x.id] && PROGRAM_META[x.id].cdbg && x.fit !== "none"; }) });
        add(e);
      });
    });

    // ---------------- CDBG (generic, only when no named CDBG program covers the location) ----------------
    if (!anyCdbgNamed && org !== "tribal") {
      var cdbg = {
        id: "cdbg", rank: 5, title: "Community Development Block Grant (CDBG)",
        scope: "Federal (HUD) · Through your city, county, or the State",
        url: HUD_CDBG_URL, linkLabel: "View official program page",
        how: gov ? "Ask your state or county CDBG administrator whether your community is an entitlement community or applies through the State program." : "Ask your city or county community development office whether they would apply for, or fund, this project through their CDBG program.",
        points: [
          "Who can apply: local governments; nonprofits and others are funded through their city, county, or the State, not directly by HUD.",
          CDBG_TEST,
          org === "church" ? "CDBG can’t pay for space used mainly as a principal place of worship; mixed-use costs are shared in proportion to the eligible use." : "",
          small ? "For " + B + ", federal requirements such as environmental review and, for construction, labor standards can be a lot of paperwork." : ""
        ]
      };
      if (gov) {
        cdbg.fit = "possible"; cdbg.route = "direct";
        cdbg.why = "As a local government, you may be able to apply directly (if you’re an entitlement community) or through the State program. CDBG commonly funds public facilities and infrastructure like " + P + " improvements.";
      } else if (charitable || org === "other") {
        cdbg.fit = "possible"; cdbg.route = "local";
        cdbg.why = "CDBG can fund " + P + " projects by nonprofits, but the money reaches you through a local government, not directly from HUD.";
        if (a.lmi === "yes") cdbg.why += " You indicated the project mostly serves people with low or moderate incomes, which lines up with CDBG’s main national objective.";
      } else if (cdbgForProfit) {
        cdbg.fit = "possible"; cdbg.route = "local";
        cdbg.why = org === "small_business"
          ? "CDBG isn’t available directly to businesses, but some cities and counties use it for small-business, façade, or job-creation programs."
          : "CDBG isn’t available directly to property owners, but local governments use it for income-qualified home repair and some historic rehabilitation.";
      } else {
        cdbg.fit = "unlikely"; cdbg.basis = "applicant";
        cdbg.why = "CDBG flows through local governments, and " + (org === "hoa" ? "an HOA’s private common areas rarely meet a CDBG national objective." : "you indicated " + orgText + ".");
        cdbg.partner = org === "hoa" ? "If the drainage or access problem affects a wider low- and moderate-income area, your city or county could consider it as a public project." : "";
      }
      add(cdbg);
    }

    // ---------------- Indian CDBG (tribes) ----------------
    if (org === "tribal") {
      add({
        id: "icdbg", rank: 4, title: "Indian Community Development Block Grant (ICDBG)",
        scope: "Federal (HUD) · Tribal program", fit: "likely", route: "direct",
        why: "Federally recognized tribes apply to HUD’s ICDBG program directly, rather than through city, county, or state CDBG. It can fund community facilities and infrastructure like " + P + " improvements.",
        how: "Check HUD’s Office of Native American Programs for the current Notice of Funding Opportunity and talk with your area ONAP office.",
        points: ["Who can apply: federally recognized tribes and eligible tribal organizations.", "Awarded competitively through an annual HUD funding notice.", CDBG_TEST],
        url: ICDBG_URL, linkLabel: "View official program page"
      });
    }

    // ---------------- USDA Rural Development Community Facilities ----------------
    var usdaApplicant = gov || org === "nonprofit" || org === "community" || org === "tribal";
    var usdaMaybe = org === "church" || org === "other";
    var sizeText;
    var cityName = displayCity(a);
    if (size.basis === "county") sizeText = a.county + " County has fewer than 20,000 residents in total, so any community in it is under USDA’s 20,000-resident limit.";
    else if (size.basis === "city") sizeText = "Based on 2020 Census counts, " + cityName + (size.value === "yes" ? " has fewer than 20,000 residents." : " has more than 20,000 residents.");
    else if (size.value === "yes") sizeText = "You indicated the community has about 20,000 people or fewer.";
    else if (size.value === "no") sizeText = "You indicated the community has more than about 20,000 people.";
    else sizeText = "You weren’t sure about the community’s population.";
    var mapPoint = "USDA looks at the town or service area, not the county. Check the exact address on USDA’s eligibility map.";
    var usda = {
      id: "usda", rank: 6, title: "USDA Rural Development Community Facilities",
      scope: "Federal (USDA) · Rural areas", url: USDA_CF_URL, linkLabel: "View official program page",
      links: [{ label: "USDA eligibility map", url: USDA_MAP_URL }],
      how: "Check the address on USDA’s eligibility map, then contact the USDA Rural Development office for Colorado to talk through the project.",
      points: [
        "Who can apply: public bodies, community-based nonprofits, and federally recognized tribes.",
        "The facility must provide an essential community service; private, commercial, or business undertakings aren’t eligible.",
        size.conflict ? (size.basis === "county"
          ? "You answered that the community has more than 20,000 people, but " + a.county + " County’s total population is under 20,000, so I treated the area as rural. Please confirm on the map."
          : "Your community-size answer doesn’t match 2020 Census counts for " + cityName + ", so I used the Census count. Please confirm on the map.") : "",
        (size.cityUnknown && size.basis !== "county") ? mapPoint : "",
        org === "church" ? "USDA funds can’t pay for a sanctuary, chapel, or other principal place of worship, and the facility must serve the wider community." : "",
        a.lmi === "yes" ? "USDA’s grant share is higher in smaller, lower-income communities, so the income profile you described may help." : ""
      ]
    };
    if (!usdaApplicant && !usdaMaybe) {
      usda.fit = org === "hoa" ? "unlikely" : "none"; usda.basis = "applicant";
      usda.why = "You indicated " + orgText + ". USDA Community Facilities serves public bodies, community-based nonprofits, and tribes, for facilities that serve the wider community.";
      usda.partner = org === "hoa" ? "A town, county, or special district could apply for an essential public facility (such as public drainage) that serves the wider community, not just HOA members." : "";
      usda.points = usda.points.slice(0, 1);
    } else if (size.value === "no") {
      usda.fit = size.cityUnknown ? "unlikely" : "none"; usda.basis = "location";
      usda.why = sizeText + " The direct loan and grant program generally serves communities of 20,000 or fewer; USDA’s separate loan-guarantee program (made through a commercial lender) reaches areas up to 50,000. USDA’s eligibility map can confirm a specific address.";
    } else {
      usda.fit = size.value === "yes" && usdaApplicant && !metro ? "likely" : "possible";
      usda.route = "direct";
      usda.why = sizeText + " As " + orgText + ", you may be able to use USDA Community Facilities to build or improve an essential community facility, such as " + P + " improvements, in a qualifying rural area.";
      if (size.value === "unsure") usda.why += " It’s worth checking the address on USDA’s eligibility map.";
      if (metro && size.value === "yes") usda.points.push("Most Denver-metro communities are above the limit; a few smaller places may still qualify, so USDA should confirm the location.");
    }
    add(usda);

    // ---------------- Financing ----------------
    if (!gov) {
      var fin = { id: "financing", rank: 3, route: "direct" };
      var sbaOk = org === "small_business" || (org === "private_owner" && a.propertyType === "commercial_occupied");
      if (sbaOk) {
        fin.title = "SBA 7(a) / 504 and conventional loans";
        fin.scope = "Federal (SBA) · Lender financing";
        fin.fit = "likely";
        fin.why = (org === "small_business" ? "As a small business" : "Because your own business occupies the property") + ", SBA-backed and conventional loans are a common way to fund " + P + " improvements. These are loans, not grants.";
        fin.url = SBA_URL; fin.linkLabel = "View SBA loan programs";
        fin.points = ["Borrowers generally must operate for profit, meet SBA size standards, and show the ability to repay.",
          big ? "At this size, ask a lender about SBA 504 (a bank loan paired with a Certified Development Company loan) for owner-occupied real estate or major equipment." : "",
          small ? "For " + B + ", compare loan costs against any local business or façade grants." : ""];
        fin.how = "Ask a bank or credit union that is an SBA lender about 7(a) or 504 options and what they would need from you.";
      } else {
        fin.title = org === "private_owner" && a.propertyType === "residential" ? "Home-improvement financing" : "Conventional / community lender financing";
        fin.scope = "Banks, credit unions, and community lenders · Financing";
        fin.fit = org === "hoa" ? "likely" : "possible";
        if (org === "hoa") {
          fin.why = "HOAs commonly pay for common-area projects with reserves, a special assessment, or a loan from a community bank or credit union repaid through assessments.";
        } else if (org === "private_owner") {
          fin.why = a.propertyType === "residential"
            ? "SBA loans are for businesses, so they generally aren’t an option for a home; a bank, credit union, or home-equity loan may be."
            : "A conventional loan from a bank or credit union is the most realistic financing path; SBA generally doesn’t lend to landlords or investors who don’t occupy the property.";
        } else {
          fin.why = "Banks, credit unions, and community development lenders make facility loans to " + (org === "church" ? "churches" : "nonprofits and community organizations") + ", subject to underwriting and the ability to repay.";
        }
        if (small) fin.why += " Because this is a relatively small project (under $50,000), compare borrowing costs and repayment requirements against your reserves" + (org === "hoa" ? ", a special assessment," : "") + " and any available local grants before pursuing financing.";
        else if (big) fin.why += " At " + B.replace(/^a /, "") + ", many organizations combine a loan with grants and a capital campaign.";
        fin.how = "Ask a community bank or credit union that works with " + (org === "hoa" ? "HOAs" : org === "private_owner" ? "property owners" : "nonprofits") + " what terms might look like, and get a rough payment estimate to compare with grant timelines.";
        fin.points = [org !== "private_owner" ? "SBA loans are generally not available to nonprofits, churches, or HOAs." : "",
          "Lenders look at income (dues, donations, or revenue), reserves, and collateral.",
          org === "hoa" ? "Check your governing documents for any owner vote needed to borrow or levy an assessment." : ""];
        fin.url = ""; fin.linkLabel = "";
      }
      add(fin);
    }

    // ---------------- Foundations ----------------
    {
      var fd = { id: "foundation", rank: 7, title: "Foundation and private grants", scope: "Private foundations · Grants", url: "", linkLabel: "", route: "direct" };
      fd.how = "Make a short list of Colorado funders whose priorities match " + P + " projects, and read each one’s eligibility rules before reaching out.";
      fd.points = ["Competitive, with each funder’s own priorities and timelines.", "Capital requests are funded less often than programs."];
      if (org === "nonprofit" || org === "community") {
        if (a.c3 === "neither") {
          fd.fit = "possible"; fd.route = "partner";
          fd.why = "Foundations fund " + P + " projects when the work fits their priorities, but most require 501(c)(3) status or a fiscal sponsor, and you indicated neither.";
          fd.how = "Find a fiscal sponsor whose mission fits the project, then approach funders through that sponsor.";
        } else {
          fd.fit = "likely";
          fd.why = "As " + orgText + ", you’re the kind of applicant many Colorado foundations fund, when " + P + " work lines up with a funder’s priorities.";
          if (org === "community" && a.c3 !== "c3" && a.c3 !== "fiscal") fd.points.push("Most foundations require 501(c)(3) status or a fiscal sponsor.");
        }
      } else if (org === "church") {
        fd.fit = "possible";
        fd.why = "Some foundations fund churches for community-use spaces or programs open to everyone; many don’t fund worship space or religious organizations at all.";
        fd.points.push("Check each funder’s guidelines on faith-based applicants.");
      } else if (gov || org === "tribal" || org === "other") {
        fd.fit = "possible";
        fd.why = gov ? "Some foundations support public projects, often alongside a local nonprofit partner." : org === "tribal" ? "Many funders make grants to tribal governments; some prefer a 501(c)(3) partner." : "Eligibility depends on your organization’s legal status (501(c)(3), government, or other).";
      } else if (org === "hoa") {
        fd.fit = "possible"; fd.route = "partner";
        fd.why = "An HOA generally isn’t a typical direct recipient of foundation grants. But if the " + P + " work benefits the wider community, it may be pursued through an eligible nonprofit partner or fiscal sponsor.";
        fd.how = "Look for a nonprofit partner, such as a watershed, trails, or community group, whose mission covers the public benefit, and ask whether it would sponsor or co-apply.";
        fd.points = ["Private foundations generally fund 501(c)(3) public charities and governments.", "A partner project usually needs a clear public benefit beyond HOA members."];
      } else {
        fd.fit = "unlikely"; fd.basis = "applicant";
        fd.why = "Private foundations generally make grants to 501(c)(3) public charities and governments, not to " + (org === "small_business" ? "businesses" : "private owners") + ".";
        fd.partner = "A nonprofit partner could apply only if the project has a genuine community purpose beyond the property.";
        fd.points = [];
      }
      add(fd);
    }

    // ---------------- Capital campaign ----------------
    if (charitable || org === "other") {
      add({
        id: "campaign", rank: org === "church" ? 0 : 8, title: "Capital campaign / community fundraising",
        scope: "Your supporters · Donations", fit: org === "other" ? "possible" : "likely", route: "direct",
        why: org === "church"
          ? "For many churches, a capital campaign is the most realistic way to fund " + P + " improvements, and it isn’t limited by the restrictions that public programs place on worship space."
          : "Donations aren’t limited by location, and a campaign can fund " + P + " improvements directly or build the match many grants require.",
        how: "Draft a one-page case for support with the project’s purpose, cost, and timeline, and test it with a few key supporters.",
        points: ["Takes a clear project story, a realistic budget, and time.", "Some grant programs want to see committed contributions."],
        url: "", linkLabel: ""
      });
    } else if (org === "hoa") {
      add({
        id: "campaign", rank: 90, title: "Capital campaign / community fundraising", scope: "Donations",
        fit: "unlikely", basis: "applicant",
        why: "Donations to an HOA generally aren’t tax-deductible, so owner contributions usually come through dues or a special assessment rather than a campaign.",
        partner: "If the project has a public benefit, a nonprofit partner could raise donations for that part of it.",
        points: [], url: "", linkLabel: ""
      });
    }

    // ---------------- Advice (kept separate from the opportunity lists) ----------------
    var readyMsgs = [];
    if (a.match === "no") readyMsgs.push("Matching funds aren’t in place yet. Many grant programs require a cash match or other committed funds, so it helps to look at reserves, fundraising, or a partner’s contribution alongside any grant research.");
    if (a.stage === "conceptual" || a.budgetReady === "no") readyMsgs.push("Most funding applications need a clearly defined project and a realistic budget, even at a preliminary level. Getting those pieces in place is often the most useful next step.");
    var advice = {
      first: (a.budgetReady === "no" && a.match === "no") || a.stage === "conceptual",
      messages: readyMsgs
    };

    entries.forEach(function (e, i) { e._i = i; });
    entries.sort(function (x, y) { return (x.rank - y.rank) || (x._i - y._i); });
    entries.forEach(function (e) { delete e._i; });
    return { entries: entries, size: size, advice: advice };
  }

  // Per-program adjustments: separates "you can't apply directly" from "the project doesn't fit",
  // adds partner pathways, and personalizes the reason.
  function adjustProgram(e, a, m, c) {
    var id = e.id;
    var orgText = orgPhrase(c.org);
    var govOnly = m.applies === "gov";
    if (e.fit === "none") e.basis = "applicant";
    if (c.gov) e.route = "direct";
    else if (m.cdbg) e.route = "local";
    else if (govOnly) e.route = "partner";

    if (id === "goco-land" && !c.gov && !(c.org === "nonprofit" || c.org === "community" || c.org === "tribal")) {
      e.fit = c.org === "hoa" ? "unlikely" : "none"; e.basis = "applicant";
      e.why = "GOCO Land Acquisition funds fee-simple land purchases with public access, made by local governments, special districts, or land conservation organizations.";
      e.partner = c.org === "hoa" ? "A local government or land trust would need to be the buyer and applicant, and the land would need public access." : "";
      return;
    }
    if (id === "goco-ci" || id === "goco-land") {
      if (c.gov && c.small && e.fit === "likely") e.fit = "possible";
      if (!c.gov) {
        if (c.org === "church" || c.org === "small_business" || c.org === "private_owner") { e.fit = "none"; e.basis = "applicant"; }
        else { e.fit = "possible"; e.route = "partner"; }
      }
      e.why = c.gov
        ? "Your project includes recreation, and local governments are among GOCO’s eligible applicants."
        : "Your project includes recreation, but GOCO limits direct applicants to local governments, Title 32 special districts, land conservation organizations, and Colorado Parks and Wildlife. " + (e.fit === "none" ? "You indicated " + orgText + "." : "An eligible partner may be able to apply for a project with public outdoor benefits.");
      if (!c.gov && c.org === "nonprofit") e.points.push("If your nonprofit is a land conservation organization, you may be able to apply directly.");
      if (!c.gov) e.points.push("GOCO funds public outdoor amenities, so a private amenity is unlikely to fit unless it is open to the public; confirm with GOCO’s regional officer.");
      if (c.small) e.points.push("Community Impact grants start at $100,000, so a project under $50,000 would need to be part of a larger effort.");
      e.how = c.gov ? "Contact GOCO’s regional officer well before the concept paper deadline." : "Ask your city, county, parks district, or a local land trust whether it would lead an application, then contact GOCO’s regional officer together.";
    } else if (id === "dola-eiaf") {
      e.why = c.gov ? "DOLA’s EIAF program funds public facilities for political subdivisions, especially in communities affected by energy and mineral development." : "EIAF is limited to political subdivisions and state agencies. You indicated " + orgText + ", which DOLA lists as not eligible.";
      if (!c.gov) e.fit = "none";
      e.how = c.gov ? "Contact your DOLA Regional Manager before applying; DOLA requires it." : "Only relevant if your town, county, or district takes on its own public project.";
    } else if (m.cdbg) {
      e.points.push(CDBG_TEST);
      if (c.org === "church") e.points.push("CDBG can’t pay for space used mainly as a principal place of worship.");
      if (c.org === "hoa" && e.fit !== "none") { e.fit = "unlikely"; e.basis = "project"; e.partner = "If the problem affects a wider low- and moderate-income area, the local government could take it on as a public project."; }
      if (id === "dola-cdbg" && e.fit === "none") {
        e.basis = "location";
        e.why = "DOLA lists your county or city as outside the State CDBG program because it receives CDBG through its own entitlement program" + (c.hasLocalCdbg ? " (listed separately)." : ".");
        e.partner = "";
      } else if (id === "dola-cdbg") {
        e.why = c.gov ? "Your community appears to be outside the HUD entitlement areas, so DOLA’s State CDBG program may be your CDBG route." : "DOLA’s State CDBG program serves non-entitlement communities like yours, but only local governments apply; they may apply on behalf of nonprofits.";
        if (c.small) e.points.push("For a project under $50,000, the federal paperwork may outweigh the grant.");
      } else if (!e.why) {
        e.why = c.gov ? "This is the CDBG program that serves your location." : "This is the CDBG program that serves " + c.place + ". You’d apply to (or be sponsored by) the city or county that runs it, not to HUD.";
      }
      if (c.org === "hoa" && e.fit === "unlikely") e.why = "CDBG reaches projects only through local governments, and an HOA’s private common areas rarely meet a CDBG national objective.";
      if (a.lmi === "yes" && e.fit !== "none") e.why += " You indicated the project mostly serves people with low or moderate incomes, which helps.";
      if (a.sponsor === "yes" && !c.gov) e.points.push("You mentioned a local government may sponsor or partner, which is usually the key first step for CDBG.");
      e.how = c.gov ? "Talk with the program’s staff about the next cycle and your project’s national objective." : "Contact the program’s staff to ask whether the project fits their priorities and when the next cycle opens.";
    } else if (id === "cwcb-wpg") {
      if (!c.gov && (c.org === "hoa" || c.org === "private_owner" || c.org === "small_business" || c.org === "church")) e.route = "direct";
      e.why = "Your project includes " + c.P + ". Water Plan Grants may fit if the work has a qualifying water-resource or watershed component (for example under Watershed Health & Recreation), not routine drainage alone.";
      e.points = ["Who can apply: governmental entities, covered entities with an approved water conservation plan, and private entities such as mutual ditch companies, nonprofit corporations, and partnerships." + (c.org === "hoa" ? " An HOA organized as a nonprofit corporation may qualify." : "")];
      e.how = "Contact CWCB’s Regional Grant Manager for your basin several months before applying to ask whether the project fits a Water Plan category.";
    } else if (id === "cwcb-wsrf") {
      if (!c.gov) { e.fit = "unlikely"; e.basis = "project"; }
      e.why = "WSRF focuses on water supply needs (studies, design, and infrastructure replacement), and requests need basin roundtable approval first. " + (c.gov ? "It may fit if the project has a water supply component." : "Routine drainage usually doesn’t fit.");
      e.points = ["Who can apply: governmental entities and private entities, including nonprofit corporations and individuals."];
    } else if (id === "cwcb-loan") {
      if (c.small) { e.fit = "unlikely"; e.basis = "project"; e.why = "CWCB recommends a minimum loan request of $100,000, so a project under $50,000 is unlikely to fit."; }
      else e.why = "CWCB’s low-interest loans can finance flood control and other water projects that align with Colorado’s Water Plan. This is a loan, not a grant.";
    } else if (id === "cdphe-srf") {
      if (!c.gov) { e.fit = "unlikely"; e.basis = "applicant"; }
      e.why = c.gov ? "The State Revolving Fund finances publicly owned water, wastewater, and stormwater systems; projects must first be on the annual eligibility survey." : "The State Revolving Fund is for publicly owned systems (and private nonprofit drinking water systems), so it isn’t a direct fit for " + orgText + ".";
    } else if (id === "cdot-tap") {
      if (e.fit === "none") e.why = "CDOT lists local governments, transit and natural resource agencies, schools, tribal governments, and smaller MPOs as eligible applicants. You indicated " + orgText + ".";
      else e.why = "Your project includes " + c.P + ", and TAP funds trails, pedestrian and bicycle facilities, and related transportation work.";
      if (c.small) e.points.push("Infrastructure grants start at $250,000.");
    } else if (id === "mhfd") {
      e.why = c.gov ? "Your project includes drainage or stormwater work in the Mile High Flood District, which shares costs on master-planned projects with local governments." : "MHFD works only with local governments on master-planned projects.";
      if (!c.gov) e.basis = "applicant";
    } else if (id === "shf") {
      e.why = "Your project includes historic preservation" + (a.historicStatus === "listed" ? " and you indicated the property is listed or determined eligible" : "") + ". The State Historical Fund supports preservation work statewide.";
      e.points.push("Cash match: 25% for nonprofit or government owners, 50% for private or for-profit owners.", "Physical work requires a National, State, or local designation before applying.");
    } else if (id === "cdphe-wq") {
      e.why = "CDPHE’s water quality grants sometimes fund stormwater and watershed work through periodic requests for applications; who can apply depends on each request" + (c.org === "hoa" ? ", and some have included watershed groups and impacted landowners." : ".");
    } else if (id === "cdphe-small") {
      e.why = "This program serves communities of 5,000 people or fewer with water and wastewater needs.";
    } else if (id === "dola-redi") {
      e.why = "REDI funds rural economic development projects that create or retain jobs, for rural municipal and county governments.";
    } else if (id === "dola-mainstreet") {
      e.why = "Colorado Main Street mainly offers technical assistance and support for downtown revitalization in participating communities.";
    } else if (id === "chf") {
      e.why = "Your project involves " + c.P + ", and the Colorado Health Foundation occasionally funds capital projects tied to community health.";
      if (c.org === "hoa") { e.fit = "unlikely"; e.basis = "applicant"; e.why = "The Colorado Health Foundation funds 501(c)(3)s, Colorado public agencies, and groups with a fiscal sponsor, and its focus is community health."; e.partner = "A nonprofit partner could apply for a community-health project open to everyone."; }
      if (e.fit === "none") e.why = "The Colorado Health Foundation doesn’t fund for-profit organizations or individuals.";
    }

    if (!e.why) {
      e.why = e.fit === "none"
        ? "Based on who can apply, this program doesn’t appear to fit " + orgText + "."
        : "This program serves " + (e.scope.indexOf("State") !== -1 ? "Colorado" : c.place) + " and can fund projects like yours (" + c.P + ").";
    }
    if (e.route === "partner" && e.fit !== "none" && e.fit !== "unlikely" && m.partner && e.how === DEFAULT_HOW) e.how = m.partner + " Then contact the program staff together.";
    if ((e.fit === "none" || e.fit === "unlikely") && !e.partner && govOnly) e.partner = "Ask your city or county whether they would apply as the lead agency.";
    if ((e.fit === "none" || e.fit === "unlikely") && !e.basis) e.basis = "applicant";
  }

  function fitLabel(fit) {
    if (fit === "likely") return "Good match";
    if (fit === "possible") return "Possible match";
    if (fit === "unlikely") return "Unlikely fit";
    return "Doesn't qualify";
  }
  var ROUTE_TEXT = { direct: "You may be able to apply directly", local: "Through your city or county", partner: "Through an eligible partner" };
  var BASIS_TEXT = { applicant: "as a direct applicant", project: "for this project", location: "for this location" };
  function tagText(e) {
    if (e.fit === "none" || e.fit === "unlikely") return BASIS_TEXT[e.basis] || "";
    return ROUTE_TEXT[e.route] || "";
  }
  function sectionOf(e) {
    if (e.fit === "likely") return "A";
    if (e.fit === "possible") return "B";
    return "C";
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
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

  var STAGE_PRIORITY = {
    conceptual: "Because the project is still a conceptual idea, the priority now is a preliminary scope and cost estimate; most funders and lenders ask for those first.",
    planning: "Because the project is in planning, the priority now is to settle the scope, a preliminary budget, and who the applicant will be, including any local government partner.",
    planned: "Because the project is already planned or designed, the priority now is matching it to upcoming deadlines and gathering cost estimates, plans, and proof of ownership or site control.",
    ready: "Because the project is ready to build, confirm timing with each program before work starts; many grants won’t pay for costs incurred before an award."
  };

  function lowerFirst(t) { return t.charAt(0).toLowerCase() + t.slice(1); }
  function shortTitle(e) {
    var t = e.title.replace(/ \/ /g, " or ");
    return (e.id === "local" || e.id === "foundation" || e.id === "campaign" || (e.id === "financing" && !/^SBA/.test(t))) ? lowerFirst(t) : t;
  }

  function initialAssessment(a, model, groups) {
    var parts = [];
    var top = groups.A.slice(0, 3).map(shortTitle);
    if (top.length) {
      parts.push("Based on your answers, the most practical paths to explore first are " + listJoin(top) + ".");
    } else {
      parts.push("Based on your answers, none of the paths I review is a strong match right now, which is common for " + orgPhrase(a.org) + ". A few conversations, listed below, are usually more useful than more research.");
    }
    var partnerCount = groups.B.filter(function (e) { return e.route === "partner"; }).length;
    if (partnerCount && !isGov(a.org)) {
      parts.push((partnerCount === 1 ? "One more option" : "Several more options") + " would need an eligible partner, such as your city, county, a special district, a land trust, or a nonprofit fiscal sponsor, to apply.");
    }
    if (STAGE_PRIORITY[a.stage]) parts.push(STAGE_PRIORITY[a.stage]);
    parts.push("This is a preliminary read, not an eligibility determination.");
    return parts.join(" ");
  }

  function entryLinks(e) {
    var html = "";
    if (e.url) {
      html += "<a class=\"btn btn-outline-navy opp-link\" href=\"" + escapeHtml(e.url) + "\"" + (e.internal ? "" : " target=\"_blank\" rel=\"noopener\"") + ">" + escapeHtml(e.linkLabel || "View official program page") + "</a>";
    }
    (e.links || []).forEach(function (l) {
      html += "<a class=\"opp-sublink\" href=\"" + escapeHtml(l.url) + "\" target=\"_blank\" rel=\"noopener\">" + escapeHtml(l.label) + "</a>";
    });
    return html ? "<div class=\"opp-links\">" + html + "</div>" : "";
  }

  function timingHtml(e) {
    if (!e.meta) return "";
    var t = programTiming(e.meta);
    return "<p class=\"opp-timing\"><strong>Timing.</strong> " + escapeHtml(t.lines.join(" ")) + "</p>" +
      "<p class=\"opp-verified\">Last verified: " + escapeHtml(t.verified) + (e.program ? " · " + escapeHtml(e.program.agency) : "") + "</p>";
  }

  function fullEntryHtml(e) {
    var tag = tagText(e);
    var points = e.points.length ? "<h5>Important considerations</h5><ul class=\"opp-points\">" + e.points.map(function (p) { return "<li>" + escapeHtml(p) + "</li>"; }).join("") + "</ul>" : "";
    var timing = timingHtml(e);
    // Keep the card short: on Possible entries the considerations and timing sit in an expandable block.
    var body;
    if (sectionOf(e) === "A") {
      body = points + timing;
    } else {
      body = (points || timing) ? "<details class=\"opp-more\"><summary>Who can apply, restrictions, and timing</summary>" + points + timing + "</details>" : "";
    }
    return (
      "<article class=\"opp opp--" + sectionOf(e) + "\">" +
        "<div class=\"opp-head\">" +
          "<h4>" + escapeHtml(e.title) + "</h4>" +
          "<span class=\"assess-fit assess-fit--" + escapeHtml(e.fit) + "\">" + escapeHtml(fitLabel(e.fit)) + "</span>" +
        "</div>" +
        "<p class=\"opp-scope\">" + escapeHtml(e.scope) + (tag ? " <span class=\"opp-route\">" + escapeHtml(tag) + "</span>" : "") + "</p>" +
        "<h5>Why it may fit</h5><p>" + escapeHtml(e.why) + "</p>" +
        "<h5>How to pursue it</h5><p>" + escapeHtml(e.how) + "</p>" +
        body +
        entryLinks(e) +
      "</article>"
    );
  }

  function compactEntryHtml(e) {
    var tag = tagText(e);
    return (
      "<li class=\"opp-c\">" +
        "<div class=\"opp-c-head\"><strong>" + escapeHtml(e.title) + "</strong> " +
          "<span class=\"assess-fit assess-fit--" + escapeHtml(e.fit) + "\">" + escapeHtml(fitLabel(e.fit) + (tag ? " " + tag : "")) + "</span></div>" +
        "<p>" + escapeHtml(e.why) + "</p>" +
        (e.partner ? "<p class=\"opp-partner\"><strong>Could a partner change that?</strong> " + escapeHtml(e.partner) + "</p>" : "") +
        (e.url && !e.internal ? "<p class=\"opp-c-link\"><a href=\"" + escapeHtml(e.url) + "\" target=\"_blank\" rel=\"noopener\">Official page</a>" + (e.meta ? " · Last verified: " + escapeHtml(e.meta.verified || VERIFIED) : "") + "</p>" : "") +
      "</li>"
    );
  }

  // Shows the first entries and tucks the rest behind a "Show N more" button.
  // Lists at or under the limit render in full with no button.
  var SHOW_FIRST = 5;
  function cappedList(key, list, fn, tag, cls, limit) {
    if (list.length <= limit) return "<" + tag + " class=\"" + cls + "\">" + list.map(fn).join("") + "</" + tag + ">";
    var rest = list.length - SHOW_FIRST;
    var id = "opp-more-" + key;
    return (
      "<" + tag + " class=\"" + cls + "\">" + list.slice(0, SHOW_FIRST).map(fn).join("") + "</" + tag + ">" +
      "<" + tag + " class=\"" + cls + " opp-overflow\" id=\"" + id + "\" hidden>" + list.slice(SHOW_FIRST).map(fn).join("") + "</" + tag + ">" +
      "<button type=\"button\" class=\"opp-toggle no-print\" aria-expanded=\"false\" aria-controls=\"" + id + "\" data-more=\"Show " + rest + " more\">Show " + rest + " more</button>"
    );
  }
  function wireToggles() {
    $all(".opp-toggle", results).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var panel = document.getElementById(btn.getAttribute("aria-controls"));
        if (!panel) return;
        var open = btn.getAttribute("aria-expanded") === "true";
        setToggle(btn, panel, !open);
      });
    });
  }
  function setToggle(btn, panel, open) {
    panel.hidden = !open;
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    btn.textContent = open ? "Show fewer" : btn.getAttribute("data-more");
  }

  function adviceHtml(a, model) {
    var items = model.advice.messages.slice();
    if (!items.length) return "";
    return (
      "<section class=\"assess-advice\" aria-labelledby=\"assess-advice-title\">" +
        "<h3 id=\"assess-advice-title\">Getting funding-ready</h3>" +
        "<p class=\"assess-advice-sub\">General advice, separate from the funding opportunities " + (model.advice.first ? "below" : "above") + ".</p>" +
        "<ul>" + items.map(function (m) { return "<li>" + escapeHtml(m) + "</li>"; }).join("") + "</ul>" +
      "</section>"
    );
  }

  function limitedHtml(a) {
    var sbaOk = a.org === "small_business" || (a.org === "private_owner" && a.propertyType === "commercial_occupied");
    var talks = [
      "<li><strong>Your city or county.</strong> Ask whether they run a program for this kind of project, or would sponsor or partner on one.</li>",
      "<li><strong>A bank, credit union, or community lender" + (sbaOk ? " (including an SBA lender)" : "") + ".</strong> Ask what financing could look like for the size of the project.</li>"
    ];
    if (a.org !== "municipality" && a.org !== "tribal") {
      talks.push("<li><strong>A nonprofit partner or fiscal sponsor.</strong> If the project serves the wider community, a partner can sometimes open doors to grants you can’t apply for directly.</li>");
    }
    talks.push("<li><strong>Me.</strong> I’m happy to talk through which of these conversations to start with.</li>");
    return "<div class=\"assess-limited\" role=\"note\"><p><strong>Limited options — here’s the conversation to have.</strong> None of the paths I review is a strong match right now. These conversations are usually more useful than more research:</p><ul>" + talks.join("") + "</ul></div>";
  }

  function renderResults(a, model) {
    var date = new Date().toLocaleDateString("en-US", { timeZone: "America/Denver", year: "numeric", month: "long", day: "numeric" });
    var groups = { A: [], B: [], C: [] };
    model.entries.forEach(function (e) { groups[sectionOf(e)].push(e); });
    // In section C, paths a partner could open come first, then "unlikely", then hard no's.
    var cOrder = function (e) { return (e.partner ? 0 : 2) + (e.fit === "none" ? 1 : 0); };
    groups.C = groups.C.map(function (e, i) { return { e: e, i: i }; })
      .sort(function (x, y) { return (cOrder(x.e) - cOrder(y.e)) || (x.i - y.i); })
      .map(function (x) { return x.e; });

    var glanceRows = [
      ["Organization", ORG_LABELS[a.org] || a.org],
      ["Location", locationGlance(a)],
      ["Estimated budget", BUDGET_LABELS[a.budget] || a.budget || "Not provided"],
      ["Project stage", STAGE_LABELS[a.stage] || a.stage || "Not provided"],
      ["Matching funds", MATCH_LABELS[a.match] || a.match || "Not provided"]
    ];
    var moreRows = [
      ["Project purpose", joinLabels(a.purposes, PURPOSE_LABELS) || "Not provided"],
      ["Community size (your answer)", RURAL_LABELS[a.rural] || a.rural],
      ["Established budget", BUDGET_READY_LABELS[a.budgetReady] || a.budgetReady]
    ];
    if (hasPurpose(a, "historic") && a.historicStatus) moreRows.push(["Historic status", HISTORIC_LABELS[a.historicStatus] || a.historicStatus]);
    optionalRows(a).forEach(function (r) { moreRows.push(r); });
    function dl(rows) {
      return rows.map(function (r) { return "<div class=\"assess-answer\"><dt>" + escapeHtml(r[0]) + "</dt><dd>" + escapeHtml(r[1]) + "</dd></div>"; }).join("");
    }

    var glance =
      "<section class=\"assess-glance\" aria-labelledby=\"assess-glance-title\">" +
        "<p class=\"eyebrow\">Your project at a glance</p>" +
        "<h2 class=\"assess-results-title\" id=\"assess-results-title\" tabindex=\"-1\">" + escapeHtml(projectTitle(a)) + "</h2>" +
        "<dl class=\"assess-answers assess-answers--glance\">" + dl(glanceRows) + "</dl>" +
        "<h3 class=\"assess-initial-title\">Initial assessment</h3>" +
        "<p class=\"assess-initial\">" + escapeHtml(initialAssessment(a, model, groups)) + "</p>" +
        "<details class=\"assess-more-answers\"><summary>All of your answers</summary><dl class=\"assess-answers\">" + dl(moreRows) + "</dl>" +
          "<p class=\"assess-unused-note\">A few answers, such as whether a budget is established, don’t change the results; I use them only for my follow-up conversation with you.</p></details>" +
        "<p class=\"assess-print-meta\">Samuel Christopher Consulting · samuelchristopher.com · " + escapeHtml(date) + "</p>" +
      "</section>";

    var disclaimer = "<p class=\"assess-disclaimer\" role=\"note\"><strong>This is a preliminary starting point, not a determination of eligibility or a guarantee of funding.</strong> Program rules, deadlines, and match percentages change, so please confirm current requirements with each program. I can help you think through next steps, but I do not award funding or make eligibility decisions for any program.</p>";

    var secA =
      "<section class=\"opp-section opp-section--A\" aria-labelledby=\"opp-a-title\">" +
        "<h3 id=\"opp-a-title\">Best funding opportunities</h3>" +
        "<p class=\"opp-section-sub\">These line up best with your answers.</p>" +
        (groups.A.length ? cappedList("a", groups.A, fullEntryHtml, "div", "opp-list", 6) : limitedHtml(a)) +
      "</section>";
    var secB = groups.B.length
      ? "<section class=\"opp-section opp-section--B\" aria-labelledby=\"opp-b-title\">" +
          "<h3 id=\"opp-b-title\">Other opportunities to investigate</h3>" +
          "<p class=\"opp-section-sub\">These could work under certain conditions or through a partner.</p>" +
          cappedList("b", groups.B, fullEntryHtml, "div", "opp-list", 6) +
        "</section>"
      : "";
    var secC = groups.C.length
      ? "<section class=\"opp-section opp-section--C\" aria-labelledby=\"opp-c-title\">" +
          "<h3 id=\"opp-c-title\">Funding paths unlikely to apply</h3>" +
          "<p class=\"opp-section-sub\">Based on your answers, these don’t look like a direct fit. “Doesn’t qualify” is not a formal eligibility decision, and where a partner could change the picture, I say so.</p>" +
          cappedList("c", groups.C, compactEntryHtml, "ul", "opp-c-list", 5) +
        "</section>"
      : "";

    var advice = adviceHtml(a, model);
    var cta =
      "<section class=\"assess-cta no-print\" aria-labelledby=\"assess-cta-title\">" +
        "<h3 id=\"assess-cta-title\">Let's figure out the next step for your project.</h3>" +
        "<p>Whether you're still developing an idea or already have a project in mind, I can help you evaluate potential funding options, develop a preliminary budget, identify partnership opportunities, and organize the next steps toward making your project a reality.</p>" +
        "<p>The initial conversation is free, and there's no obligation to move forward.</p>" +
        "<a class=\"btn btn-gold\" href=\"contact.html\">Talk about your project</a>" +
      "</section>";

    results.innerHTML =
      "<div class=\"assess-results-inner\">" +
        glance +
        disclaimer +
        (model.advice.first ? advice : "") +
        secA + secB + secC +
        (model.advice.first ? "" : advice) +
        "<div class=\"assess-results-actions no-print\">" +
          "<button type=\"button\" class=\"btn btn-outline-navy\" id=\"assess-print\">Print / Save as PDF</button>" +
          "<button type=\"button\" class=\"btn btn-outline-navy\" id=\"assess-restart\">Start over</button>" +
        "</div>" +
        cta +
        "<p class=\"assess-follow-note no-print\">You can also read more in the <a href=\"funding-guide.html\">Funding Guide</a>.</p>" +
        "<p class=\"assess-privacy-note no-print\">Your answers are sent to me so I can understand the kinds of projects people are exploring. <a href=\"privacy.html\">See Privacy Policy</a>.</p>" +
      "</div>";

    results.hidden = false;
    form.hidden = true;
    var progressWrap = document.getElementById("assess-progress");
    if (progressWrap) progressWrap.hidden = true;
    setLive("Your assessment results are ready.");
    var title = document.getElementById("assess-results-title");
    if (title) title.focus();

    wireToggles();
    var printBtn = document.getElementById("assess-print");
    if (printBtn) {
      printBtn.addEventListener("click", function () { openDetailsForPrint(); window.print(); });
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

  // Printed or saved copies show everything, including the expandable details.
  function openDetailsForPrint() {
    $all("details", results).forEach(function (d) { d.setAttribute("open", ""); });
    $all(".opp-toggle", results).forEach(function (btn) {
      var panel = document.getElementById(btn.getAttribute("aria-controls"));
      if (panel) setToggle(btn, panel, true);
    });
  }
  if (window.addEventListener) window.addEventListener("beforeprint", openDetailsForPrint);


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
    if (hasPurpose(a, "historic") && a.historicStatus) {
      data.append("historic_status", HISTORIC_LABELS[a.historicStatus] || a.historicStatus);
    }
    optionalRows(a).forEach(function (row) {
      data.append(row[0].toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""), row[1]);
    });
    var bySection = { A: [], B: [], C: [] };
    var namedPrograms = [];
    pathways.entries.forEach(function (e) {
      var line = e.title + " (" + fitLabel(e.fit) + (tagText(e) ? ", " + tagText(e) : "") + ")";
      bySection[sectionOf(e)].push(line);
      if (e.program) namedPrograms.push(e.title + " (" + fitLabel(e.fit) + ")");
    });
    data.append("project_summary", projectTitle(a));
    data.append("best_opportunities", bySection.A.join("; ") || "None");
    data.append("other_opportunities", bySection.B.join("; ") || "None");
    data.append("unlikely_paths", bySection.C.join("; ") || "None");
    data.append("matched_funding_categories", bySection.A.concat(bySection.B, bySection.C).join("; "));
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
