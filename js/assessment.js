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
  }

  function validateStep(step) {
    var a = getAnswers();
    if (step === 1 && !a.org) return "Please choose an organization type to continue.";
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
    var waterRelated = hasPurpose(a, "drainage") || hasPurpose(a, "stormwater");
    var communityLike = hasPurpose(a, "community_facility") || hasPurpose(a, "infrastructure") || hasPurpose(a, "building") || hasPurpose(a, "accessibility") || hasPurpose(a, "housing") || hasPurpose(a, "site");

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
        stateConsider.push("DOLA’s EIAF program is generally open to political subdivisions of the state (municipalities, counties, special districts, and similar). Private businesses and nonprofits are not eligible as direct applicants, and a local government may not typically act as a pass-through for those organizations. DOLA asks applicants to talk with a Regional Manager before applying, and many awards require a local match (often 1:1 on common EIAF grant tiers). Confirm current requirements with DOLA.");
        stateFit = "likely";
      } else {
        stateWhy.push("Some Colorado state programs can still be relevant, though several are designed first for local governments.");
        stateConsider.push("DOLA’s Energy/Mineral Impact Assistance Fund is generally for political subdivisions, not private businesses or nonprofits as direct applicants. If a DOLA program seems like a fit, the usual path is to work with an eligible local government.");
      }

      if (hasPurpose(a, "historic")) {
        stateWhy.push("History Colorado’s State Historical Fund (SHF) supports historic preservation projects and is available statewide, including in the Denver metro area.");
        if (a.historicStatus === "listed") {
          stateConsider.push("SHF Competitive Grants currently require a 25% cash match of total project costs for nonprofit or governmental entity owners and a 50% cash match for private or for-profit owners. If the project includes physical work, a National, State, or local designation is generally required before you apply.");
        } else if (a.historicStatus === "maybe") {
          stateConsider.push("If the work is physical, SHF generally requires a National, State, or local designation before you apply. If the property is moving toward designation, that is worth confirming with History Colorado. Competitive Grants currently require a 25% cash match of total project costs for nonprofit or governmental entity owners and a 50% cash match for private or for-profit owners.");
        } else {
          stateConsider.push("If the project includes physical work, SHF generally requires a National, State, or local historic designation before you apply. Competitive Grants currently require a 25% cash match of total project costs for nonprofit or governmental entity owners and a 50% cash match for private or for-profit owners. Confirm current rules with History Colorado.");
        }
        if (stateFit !== "likely") stateFit = "possible";
      }

      if (hasPurpose(a, "recreation")) {
        stateWhy.push("Great Outdoors Colorado (GOCO) grants can support eligible parks, trails, and open-space projects in communities across the state, including metro areas.");
        stateConsider.push("GOCO funding is generally available to Colorado cities, towns, and counties; certain Title 32 special districts; land conservation organizations; and Colorado Parks and Wildlife. School districts, libraries, and most other nonprofit or faith-based organizations are not direct applicants, though they may be able to partner with an eligible local government or land trust. Confirm current eligibility with GOCO.");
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
      fit: metro || isGov(org) ? "likely" : "possible",
      why: metro
        ? "In Denver-metro and other Front Range communities, city or county programs — and partnerships with an eligible local government — are often a practical place to start."
        : "City, county, and other local programs can be a practical path, either as direct funding or as a partner on a larger state or federal application.",
      considerations: isGov(org)
        ? "As a local government, you may be able to apply directly or help sponsor a community project. Program rules, cycles, and match requirements vary. Confirm current opportunities with the relevant city or county."
        : "Nonprofits and many other applicants typically work through an eligible local government rather than applying on their own. I can help you think through who the applicant or partner might be."
    });

    if (publicLike || org === "church") {
      var cdbgWhy = "CDBG often supports eligible community development, public facilities, infrastructure, housing, and neighborhood improvements. It can be a relevant path for this kind of project, but the route depends on where the work is located.";
      var cdbgConsider = "Some larger cities and counties receive CDBG funds directly from HUD as entitlement communities. If your community is not an entitlement, or if you are a nonprofit, you typically work through an eligible local government or, in non-entitlement areas, the State’s CDBG program. There is no single match requirement for every CDBG project. This is not a determination of eligibility; confirm with the administering community or the State.";
      if (metro) {
        cdbgConsider = "In the Denver metro area, CDBG is often a relevant path, but the route depends on the location. Some larger cities and counties receive CDBG funds directly from HUD as entitlement communities. If your community is not an entitlement, or if you are a nonprofit, you typically work through an eligible local government or, in non-entitlement areas, the State’s CDBG program. This is not a determination of eligibility.";
      }
      pathways.push({
        id: "cdbg",
        title: "CDBG",
        fit: "possible",
        why: cdbgWhy,
        considerations: cdbgConsider
      });
    }

    if (cfApplicant && (ruralYes || ruralUnsure)) {
      var usdaWhy = "USDA Rural Development Community Facilities can help eligible public bodies, community-based nonprofits, and federally recognized tribes purchase, construct, or improve essential community facilities in qualifying rural areas.";
      var usdaConsider = "For the direct loan and grant program, eligible areas generally include cities, villages, townships, and towns — including federally recognized tribal lands — with no more than 20,000 residents, based on the latest U.S. Census. The facility must provide an essential community service and does not include private, commercial, or business undertakings. USDA Rural Development can confirm a specific location. Applicants generally must be unable to finance the project from their own resources or through commercial credit at reasonable rates.";
      var usdaFit = ruralYes ? "likely" : "possible";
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
      pathways.push({
        id: "foundation",
        title: "Foundation & private grants",
        fit: "likely",
        why: "Foundation and private grants are not limited to rural areas and can be a practical path for nonprofits, churches, and other charitable projects when the work aligns with a funder’s priorities.",
        considerations: "Each funder sets its own eligibility rules, timelines, and match expectations. These grants are competitive, and a clear project scope, budget, and description of community benefit will help. I can help you think through how to get those materials ready."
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

    if (isForProfit(org)) {
      pathways.push({
        id: "sba",
        title: "Private / SBA / conventional financing",
        fit: org === "small_business" ? "likely" : "possible",
        why: org === "small_business"
          ? "SBA-backed and conventional loans are generally available to eligible for-profit small businesses for facilities, construction, and related improvements. These are loans, not grants."
          : "If the work supports an eligible for-profit business, SBA-backed or conventional financing may be worth discussing with a lender. These are loans, not grants.",
        considerations: "SBA borrowers generally must operate for profit, meet applicable size standards, and show the ability to repay. SBA financing is generally not an option for nonprofit organizations. Conventional financing through a bank or credit union may also be available, subject to underwriting."
      });
    }

    if (isCharitable(org)) {
      pathways.push({
        id: "campaign",
        title: "Capital campaigns / community fundraising",
        fit: "likely",
        why: "Donations are not limited by rural or urban location. For many churches and nonprofits, a capital campaign — sometimes combined with grants or other sources — is a realistic way to fund a facility project or to build the matching funds a grant program may require.",
        considerations: "A campaign does not have a standard match requirement of its own, but it does take a clear project story, a realistic budget, and time. If you also pursue grants, some programs will want to see committed contributions."
      });
    }

    if (a.match === "no") {
      pathways.push({
        id: "other",
        title: "Other considerations",
        fit: "possible",
        why: "Because matching funds are not in place yet, it may help to look at fundraising, reserves, or a capital campaign alongside any grant research. Many programs require a cash match or other committed funds.",
        considerations: "I can help you think through a practical order of work — clarifying the project, developing a budget, and identifying which paths are worth a closer look — before you spend time on an application."
      });
    } else if (a.stage === "conceptual" || a.budgetReady === "no") {
      pathways.push({
        id: "other",
        title: "Other considerations",
        fit: "possible",
        why: "Most funding applications need a clearly defined project and a realistic budget, even at a preliminary level. Getting those pieces in place is often the most useful next step.",
        considerations: "I can help you shape the project description, estimate costs, and prepare the supporting documents many programs ask for."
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
    if (ruralNo && !cfApplicant) {
      usdaWhy = "USDA Community Facilities generally serves public bodies, community-based nonprofits, and federally recognized tribes in rural areas of 20,000 residents or fewer. You indicated " + orgDescribed + " in a larger community.";
    } else if (ruralNo) {
      usdaWhy = "USDA Community Facilities generally serves rural areas of 20,000 residents or fewer; you indicated the project is in a larger community.";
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
      "Most private foundations focus their grants on nonprofits, churches, and other charitable or public-benefit applicants; you indicated " + orgDescribed + "."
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
    addIfMissing("federal", "Federal grants", federalWhy);

    var rank = { likely: 0, possible: 1, none: 2 };
    pathways.sort(function (x, y) {
      var rx = rank.hasOwnProperty(x.fit) ? rank[x.fit] : 3;
      var ry = rank.hasOwnProperty(y.fit) ? rank[y.fit] : 3;
      return rx - ry;
    });
    return pathways;
  }

  function fitLabel(fit) {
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
      ruralNote = "<p class=\"assess-results-note\">Because the project is in a community of more than about 20,000 people, USDA Rural Development Community Facilities is generally not a fit. Eligible areas for that program typically have populations of 20,000 or fewer. Most Denver-metro communities are above that limit; a few smaller or outlying places may still qualify, and USDA can confirm a specific location.</p>";
    }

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

    var answersHtml = answerRows.map(function (row) {
      return "<div class=\"assess-answer\"><dt>" + escapeHtml(row[0]) + "</dt><dd>" + escapeHtml(row[1]) + "</dd></div>";
    }).join("");

    var cards = pathways.map(function (p) {
      var whyHeading = p.fit === "none" ? "Why it may not fit." : "Why it may fit.";
      return (
        "<article class=\"assess-result-card\">" +
          "<p class=\"assess-fit assess-fit--" + escapeHtml(p.fit) + "\">" + escapeHtml(fitLabel(p.fit)) + "</p>" +
          "<h3>" + escapeHtml(p.title) + "</h3>" +
          "<p><strong>" + whyHeading + "</strong> " + escapeHtml(p.why) + "</p>" +
          "<p><strong>Eligibility considerations.</strong> " + escapeHtml(p.considerations) + "</p>" +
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
              "<li><strong>Doesn't qualify</strong> means, based on your answers, your project does not appear to meet this program's basic requirements.</li>" +
            "</ul>" +
          "</div>" +
          ruralNote +
        "</header>" +
        "<div class=\"assess-result-grid\">" + cards + "</div>" +
        "<section class=\"assess-summary\" aria-labelledby=\"assess-summary-title\">" +
          "<h3 id=\"assess-summary-title\">Your answers</h3>" +
          "<p class=\"assess-print-meta\">Samuel Christopher Consulting · samuelchristopher.com · " + escapeHtml(date) + "</p>" +
          "<dl class=\"assess-answers\">" + answersHtml + "</dl>" +
        "</section>" +
        "<div class=\"assess-results-actions no-print\">" +
          "<button type=\"button\" class=\"btn btn-navy\" id=\"assess-print\">Print / Save as PDF</button>" +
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
    data.append("matched_funding_categories", pathways.map(function (p) {
      return p.title + " (" + fitLabel(p.fit) + ")";
    }).join("; "));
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
