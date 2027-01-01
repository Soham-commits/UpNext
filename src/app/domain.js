// This module is shared by the browser and the scheduled search worker.
import { portalTarget } from "./portal.js";

export const stages = [
  "Found",
  "Saved",
  "Preparing",
  "Applied",
  "Interviewing",
  "Offer",
  "Rejected",
  "Follow-up needed",
];
export const arrangements = ["Remote", "Hybrid", "On-site"];
export const jobTypes = ["Full-time", "Part-time", "Internship", "Contract", "Temporary", "Volunteer"];
export const boards = {
  groww: "Groww",
  edmentum: "Edmentum",
  stripe: "Stripe",
  missionhealthcare: "Mission Healthcare",
  wpp: "WPP",
  inmobi: "InMobi",
  airbnb: "Airbnb",
  cloudflare: "Cloudflare",
  canonical: "Canonical",
  hackerrank: "HackerRank",
  rubrik: "Rubrik",
  "lever:fampay": "Fam",
  "lever:paytm": "Paytm",
  "lever:zeta": "Zeta",
  "lever:meesho": "Meesho",
  "ashby:composio": "Composio",
  "ashby:sarvam": "Sarvam",
  "ashby:g2": "G2",
  "ashby:interview-kickstart": "Interview Kickstart",
  "lever:drivetrain": "Drivetrain",
  enterpret: "Enterpret",
  karya: "Karya",
  formaaiinc3: "Forma.ai",
  "66degrees": "66degrees",
  "lever:paytmpayments": "Paytm Payments Services",
  "lever:hevodata": "Hevo Data",
  "lever:weekdayworks": "Weekday AI",
  "lever:clovirtualfashion": "CLO Virtual Fashion",
  "lever:merklescience": "Merkle Science",
  "ashby:atlys": "Atlys",
  instawork: "Instawork",
  okta: "Okta",
  gitlab: "GitLab",
  twilio: "Twilio",
  mongodb: "MongoDB",
  databricks: "Databricks",
  toast: "Toast",
  "lever:cred": "CRED",
  "ashby:certa": "Certa",
  "ashby:ema": "Ema",
  "ashby:elevenlabs": "ElevenLabs",
  "ashby:cartesia": "Cartesia",
  "workable:seekho": "Seekho",
  "workable:bestex-research": "BestEx Research",
  "workable:richpanel-1": "Richpanel",
  "workable:lokal-app": "Lokal App",
  "workable:wati-dot-i-o": "WATI.io",
  "workable:arena-investors-lp": "CCaventus Asset Management",
  "workable:iglooinsure": "Igloo",
  "workable:spt-labtech": "SPT Labtech",
  "workable:luxasia": "LUXASIA",
  "workable:lakshyadigitalglobal": "Lakshya Digital",
  "workable:apna": "Apna",
  "workable:2070health": "2070 Health",
  "smartrecruiters:freshworks": "Freshworks",
  "smartrecruiters:hitachisolutions": "Hitachi Solutions",
  "smartrecruiters:aristanetworks": "Arista Networks",
  "smartrecruiters:qadinc": "QAD, Inc.",
  "smartrecruiters:sutherland": "Sutherland",
  "smartrecruiters:westerndigital": "Western Digital",
  "lever:wayground": "Wayground",
  "lever:idt": "IDT",
  "workable:youtrip": "YouTrip",
  globalizationpartners: "G-P",
  "ashby:outmarket": "Outmarket AI",
  "ashby:certifyos": "CertifyOS",
  "ashby:kantiv": "Kantiv",
  "smartrecruiters:phonepelimited": "PhonePe",
  "smartrecruiters:intuitive": "Intuitive",
  "recruitee:futureworks": "FutureWorks Studios",
  "recruitee:careersdeltacapita": "Delta Capita",
  "recruitee:framestore": "Framestore",
  "recruitee:aidigital": "AI Digital",
  "recruitee:brainsquare": "Brainsquare",
  "recruitee:oneworks": "One Works",
  gravitonresearchcapital: "Graviton Research Capital",
  towerresearchcapital: "Tower Research Capital",
  alphagrepsecurities: "AlphaGrep",
  razorpaysoftwareprivatelimited: "Razorpay",
  zscaler: "Zscaler",
  purestorage: "Pure Storage",
  fivetran: "Fivetran",
  imc: "IMC Trading",
  tripactions: "Navan",
  agoda: "Agoda",
  elastic: "Elastic",
  aqr: "AQR Capital",
  druva: "Druva",
  coinbase: "Coinbase",
  datadog: "Datadog",
  worldquant: "WorldQuant",
  sumologic: "Sumo Logic",
  roblox: "Roblox",
  launchdarkly: "LaunchDarkly",
  "lever:mindtickle": "Mindtickle",
  jfrog: "JFrog",
  "ashby:anyscale": "Anyscale",
  mixpanel: "Mixpanel",
  figma: "Figma",
  observeai: "Observe.AI",
  anthropic: "Anthropic",
  jumptrading: "Jump Trading",
  newrelic: "New Relic",
  waymo: "Waymo",
  "ashby:temporal": "Temporal",
  "ashby:amplitude": "Amplitude",
  scaleai: "Scale AI",
  duolingo: "Duolingo",
  highradius: "HighRadius",
  turing: "Turing",
  "ashby:signoz": "SigNoz",
  "ashby:plane": "Plane",
  "ashby:tekion": "Tekion",
  "ashby:atlan": "Atlan",
  zuora: "Zuora",
  contentstack: "Contentstack",
  glance: "Glance",
  commvault: "Commvault",
  sigmoid: "Sigmoid",
  samsara: "Samsara",
  zetaglobal: "Zeta Global",
  squarepointcapital: "Squarepoint Capital",
  zenoti: "Zenoti",
  nasdaq: "Nasdaq",
  tenstorrent: "Tenstorrent",
  netskope: "Netskope",
  fastly: "Fastly",
  adyen: "Adyen",
  "ashby:zapier": "Zapier",
  "lever:extremenetworks": "Extreme Networks",
  binance: "Binance",
  pubmatic: "PubMatic",
  anaplan: "Anaplan",
  appsflyer: "AppsFlyer",
  bitgo: "BitGo",
  "lever:pocketfm": "Pocket FM",
  "ashby:gainsight": "Gainsight",
  "lever:netomi": "Netomi",
  "unstop:internships": "Unstop · Internships",
  "unstop:jobs": "Unstop · Jobs",
  "himalayas:india": "Himalayas · Remote jobs in India",
  "amazon:india": "Amazon · Jobs in India",
  "workable:innovaccer-analytics": "Innovaccer Analytics",
  "workable:prox-works": "Proximity Works",
  "lever:dnb": "Dun & Bradstreet",
  kraftonindia: "KRAFTON India",
  "ashby:smallest": "Smallest AI",
  "smartrecruiters:ixigo": "ixigo",
  "smartrecruiters:averydennison": "Avery Dennison",
  "smartrecruiters:experian": "Experian",
  "smartrecruiters:nielseniq": "NielsenIQ",
  "smartrecruiters:syngentagroup": "Syngenta Group",
  "smartrecruiters:ubisoft2": "Ubisoft",
  "smartrecruiters:ramboll3": "Ramboll",
  "smartrecruiters:turnertownsend": "Turner & Townsend",
  "smartrecruiters:assystem": "Assystem",
  "smartrecruiters:hmgroup": "H&M Group",
  "smartrecruiters:accorcorpo": "Accor",
  "smartrecruiters:boschgroup": "Bosch Group",
  "smartrecruiters:eurofins": "Eurofins",
  "smartrecruiters:accorhotel": "AccorHotel",
  "lever:brillio-2": "Brillio",
  "lever:gohighlevel": "HighLevel",
  "lever:thinkahead": "AHEAD",
  "lever:lyrahealth": "Lyra Health",
  "lever:omnidesigntech": "Omni Design Technologies",
  "lever:beghouconsulting": "Beghou Consulting",
  "lever:weloglobal": "Welo Global",
  "lever:getwingapp": "Wing Assistant",
  "lever:ttecdigital": "TTEC Digital",
  "lever:dozee": "Dozee",
  "lever:veeva": "Veeva",
  "lever:mactores": "Mactores",
  "lever:portagepointpartners": "Portage Point Partners",
  "lever:saviynt": "Saviynt",
  "lever:wmg": "Warner Music Group",
  "lever:cargo-partner": "cargo-partner",
  "lever:levelai": "Level AI",
  "lever:entrata": "Entrata",
  "lever:acceldata": "Acceldata",
  "lever:nium": "Nium",
  "lever:safe": "Safe Security",
  "lever:rws": "RWS TrainAI",
  "lever:ion": "ION Group",
  "lever:zeeco": "Zeeco",
  "lever:parallelwireless": "Parallel Wireless",
  "lever:galepartners": "GALE Partners",
  "lever:kobie": "Kobie Marketing",
  "lever:upscale-ai": "Upscale AI",
  "lever:z1tech": "Z1 Tech",
  "lever:endpointclinical": "Endpoint Clinical",
  "lever:neuron7": "Neuron7",
  "lever:resilinc": "Resilinc",
  "lever:zimperium": "Zimperium",
  "lever:pditechnologies": "PDI Technologies",
  "lever:fireworkhq": "Firework",
  "lever:bpmcpa": "BPM LLP",
  "lever:egen": "Egen",
  "lever:jumpcloud": "JumpCloud",
  "lever:omnidian": "Omnidian",
  "lever:nuvacore": "NUVACORE",
  "lever:aeva": "Aeva",
  "lever:coupa": "Coupa",
  "lever:cprime": "Cprime",
  "lever:floqast": "FloQast",
  "lever:perforce": "Perforce",
  "lever:uei": "Universal Electronics",
  "lever:shyftlabs": "ShyftLabs",
  "lever:rosaiclabs": "RosaicLabs",
  "lever:aeratechnology": "Aera Technology",
  "lever:cyderes": "Cyderes",
  "lever:gushwork": "Gushwork",
  "lever:smart-working-solutions": "Smart Working Solutions",
  "lever:vendavo": "Vendavo",
  "lever:acronaviation": "Acron Aviation",
  "lever:emma-sleep": "Emma – The Sleep Company",
  "lever:kenko": "Kenko AI",
  "lever:oneimpression": "One Impression",
  "lever:turvo": "Turvo",
  "lever:uvcyber": "UltraViolet Cyber",
  "lever:protolabs": "Protolabs",
  "lever:achievers": "Achievers",
  "lever:pattern": "Pattern",
  "lever:aleph": "Aleph",
  "lever:appzen": "AppZen",
  "lever:brightedge": "BrightEdge",
  "lever:everbridge": "Everbridge",
  "lever:moonpay": "MoonPay",
  "lever:modeln": "Model N",
  "lever:outreach": "Outreach",
  "lever:tala": "Tala",
  "lever:reply": "Reply",
  "lever:xsolla": "Xsolla",
  "lever:ampd-energy": "Ampd Energy",
  "lever:ashoka": "Ashoka",
  "lever:crypto": "Crypto.com",
  "lever:doxel": "Doxel",
  "lever:findem": "Findem",
  "lever:klearnow": "KlearNow",
  "lever:megaport": "Megaport",
  "lever:spreetail": "Spreetail",
  "lever:h1": "H1",
  "lever:matillion": "Matillion",
  "lever:sonatype": "Sonatype",
  "lever:asapp-2": "ASAPP",
  "lever:bazaarvoice": "Bazaarvoice",
  "lever:brevo": "Brevo",
  "lever:cambiumnetworks": "Cambium Networks",
  "lever:cyara": "Cyara",
  "lever:energyrecovery": "Energy Recovery",
  "lever:elfbeauty": "e.l.f. Beauty",
  "lever:factor": "Factor",
  "lever:firemon": "FireMon",
  "lever:greenlight": "Greenlight",
  "lever:novaspace": "Novaspace",
  "lever:peoplegrove": "PeopleGrove",
  "lever:sitetracker": "Sitetracker",
  "lever:smarsh": "Smarsh",
  "lever:tryjeeves": "Jeeves",
  "lever:sysdig": "Sysdig",
  "ashby:lilt-production": "LILT",
  "ashby:d-matrix": "d-Matrix",
  "ashby:riveron": "Riveron",
  "ashby:netgear": "NETGEAR",
  "ashby:opengov": "OpenGov",
  "ashby:sophos": "Sophos",
  "ashby:lumilens": "Lumilens",
  "ashby:bureau": "Bureau",
  "ashby:nivoda": "Nivoda",
  "ashby:airwallex": "Airwallex",
  "ashby:kong": "Kong",
  "ashby:openai": "OpenAI",
  "ashby:snowflake": "Snowflake",
  "ashby:drivewealth": "DriveWealth",
  "ashby:jellyfishcareers": "Jellyfish",
  "ashby:the-flex": "The Flex",
  "ashby:clickhouse": "ClickHouse",
  "ashby:pramaana-labs": "Pramaana Labs",
  "ashby:cyberhaven": "Cyberhaven",
  "ashby:lyric": "Lyric",
  "ashby:span": "SPAN",
  "ashby:handshake": "Handshake",
  "ashby:commure": "Commure",
  "ashby:aiprise": "AiPrise",
  "ashby:uipath": "UiPath",
  "ashby:vultr": "Vultr",
  "ashby:gen-digital": "Gen Digital",
  "ashby:amperos": "Amperos",
  "ashby:cognition": "Cognition",
  "ashby:junipersquare": "Juniper Square",
  "ashby:siteminder": "SiteMinder",
  "ashby:solvd": "Solvd",
  "ashby:harvey": "Harvey",
  "ashby:cerebras": "Cerebras Systems",
  "ashby:coram-ai": "Coram AI",
  "ashby:collinear-ai": "Collinear AI",
  "ashby:niural": "Niural",
  "ashby:pebl": "Pebl",
  "ashby:aptura": "Aptura",
  "ashby:neuralconcept": "Neural Concept",
  "ashby:openobserve-careers": "OpenObserve",
  "ashby:skyflow": "Skyflow",
  "ashby:lgads": "LG Ad Solutions",
  "ashby:telus-digital": "TELUS Digital",
  "ashby:hinge-health": "Hinge Health",
  "ashby:quadric": "quadric",
  "ashby:3y-health": "3Y Health",
  "ashby:diagrid": "Diagrid",
  "ashby:jobber": "Jobber",
  "ashby:menlosecurity": "Menlo Security",
  "ashby:nightfall-ai": "Nightfall AI",
  "ashby:tilthq": "Tilt Finance",
  "ashby:poshmark": "Poshmark",
  "ashby:adaption": "Adaption",
  "ashby:sieve": "Sieve",
  "ashby:coderabbit": "CodeRabbit",
  "ashby:altimate": "Altimate AI",
  "ashby:chainalysis-careers": "Chainalysis",
  "ashby:ciroos": "Ciroos",
  "ashby:claritypay": "ClarityPay",
  "ashby:hackerone": "HackerOne",
  "ashby:nirvana": "Nirvana Insurance",
  "ashby:percona": "Percona",
  "ashby:singular": "Singular",
  "ashby:blitzy": "Blitzy",
  "ashby:quantcast": "Quantcast",
  "ashby:cohort": "Cohort AI",
  "ashby:emerald-ai": "Emerald AI",
  "ashby:ontic": "Ontic",
  "ashby:madhive": "Madhive",
  "ashby:maxima": "Maxima",
  "ashby:architect": "Architect Labs",
  "ashby:build-ai": "Build AI",
  "ashby:almabase": "Almabase",
  "ashby:axelera": "Axelera AI",
  "ashby:billups": "billups",
  "ashby:broccoli": "Broccoli AI",
  "ashby:cube": "CUBE",
  "ashby:darkroom": "Darkroom",
  "ashby:dehazelabs": "Dehazelabs",
  "ashby:delinea": "Delinea",
  "ashby:demandbase": "Demandbase",
  "ashby:dualentry": "DualEntry",
  "ashby:fleek": "Fleek",
  "ashby:hercules": "Hercules",
  "ashby:josys": "Josys",
  "ashby:lemfi": "LemFi",
  "ashby:loopio": "Loopio",
  "ashby:neara": "Neara",
  "ashby:newform": "Newform",
  "ashby:ontologize": "Ontologize",
  "ashby:oscilar": "Oscilar",
  "ashby:passage": "Passage",
  "ashby:protegrity": "Protegrity",
  "ashby:secfix": "Secfix",
  "ashby:socure": "Socure",
  "ashby:notion": "Notion",
  "ashby:deepgram": "Deepgram",
  "workable:weekday-1": "Weekday AI",
  "workable:volga-partners": "Volga Partners",
  "workable:civica-uk-ltd-1": "Civica",
  "workable:valsoft-corp": "Valsoft",
  "workable:genetec-inc": "Genetec",
  "workable:euromonitor": "Euromonitor",
  "workable:tecsys": "Tecsys",
  "workable:trexquant": "Trexquant Investment",
  "workable:serko-ltd": "Serko",
  "workable:coretek-services": "Coretek",
  "workable:syntiant": "Syntiant",
  "recruitee:transperfect": "TransPerfect",
  "smartrecruiters:aecom2": "AECOM",
  "smartrecruiters:egisgroup": "Egis",
  "smartrecruiters:smithsgroup2": "Smiths Group",
  "smartrecruiters:soprasteria1": "Sopra Steria",
  "smartrecruiters:renesaselectronics": "Renesas Electronics",
  "smartrecruiters:sikaag": "Sika",
  "smartrecruiters:thenielsencompany": "Nielsen",
  "smartrecruiters:msxinternational": "MSX International",
  "smartrecruiters:veolia": "Veolia",
  "smartrecruiters:necsws": "NEC Software Solutions",
  "smartrecruiters:abbvie": "AbbVie",
  "smartrecruiters:wabtec": "Wabtec",
  "smartrecruiters:antonpaar1": "Anton Paar",
  "smartrecruiters:version1": "Version 1",
  "smartrecruiters:linkedin3": "LinkedIn",
  "smartrecruiters:wise": "Wise",
  "smartrecruiters:sia": "Sia",
  "smartrecruiters:continental": "Continental",
  "smartrecruiters:seniorplc1": "Senior plc",
  "smartrecruiters:sgs": "SGS",
  "smartrecruiters:redbull": "Red Bull",
  "smartrecruiters:blend360": "Blend360",
  "smartrecruiters:eversana1": "EVERSANA",
  "smartrecruiters:beumergroup1": "BEUMER Group",
  "smartrecruiters:collabera2": "Collabera",
  "smartrecruiters:nexthink": "Nexthink",
  "smartrecruiters:stemxpert1": "StemXpert",
  "smartrecruiters:keenfinity": "KEENFINITY",
  "smartrecruiters:m3usa": "M3 USA",
  "smartrecruiters:mirantis": "Mirantis",
  capco: "Capco",
  wppmedia: "WPP Media",
  point72: "Point72",
  ensono: "Ensono",
  coupang: "Coupang",
  ethoslife: "Ethos Life",
  fictiv: "Fictiv",
  coherehealth: "Cohere Health",
  bursonglobalcareers: "Burson",
  alphasenseindia: "AlphaSense India",
  konradgroup: "Konrad",
  alphasense: "AlphaSense",
  connectwise: "ConnectWise",
  nice: "NICE",
  gersonlehrmangroup: "GLG",
  mitsogoinc: "Mitsogo",
  addepar1: "Addepar",
  energyexemplarllc: "Energy Exemplar",
  truveta: "Truveta",
  celonis: "Celonis",
  spacexglobal: "SpaceX Global",
  emergentlabsinc: "Emergent Labs",
  arcesiumllc: "Arcesium",
  xometry: "Xometry",
  landor: "Landor",
  guidepoint: "Guidepoint",
  kaseya: "Kaseya",
  konovo: "Konovo",
  deepintent: "DeepIntent",
  doordashindia: "DoorDash India",
  netradyne: "Netradyne",
  axicorpfinancialservicesptyltd: "Axi",
  astspacemobile: "AST SpaceMobile",
  digitalocean98: "DigitalOcean",
  eclinicalsolutions: "eClinical Solutions",
  five9: "Five9",
  "jazzx-ai": "JazzX AI",
  scopely: "Scopely",
  quince: "Quince",
  galaxydigitalservices: "Galaxy",
  blinkhealth: "Blink Health",
  cloudsek: "CloudSEK",
  cognite: "Cognite",
  mediabrands: "Omnicom Media",
  "skildai-careers": "Skild AI",
  asteralabs: "Astera Labs",
  deliveroo: "Deliveroo",
  enchargeai36: "EnCharge AI",
  freshprints: "Fresh Prints",
  appian: "Appian",
  gleanwork: "Glean",
  couchbaseinc: "Couchbase",
  a3c41b8b71eff8c4: "Ivanti",
  gomotive: "Motive",
  monks: "Monks",
  nebius: "Nebius",
  neuraflash: "NeuraFlash",
  graphcore: "Graphcore",
  icapitalnetwork: "iCapital",
  sitimecorporation: "SiTime",
  aidashinc: "AiDASH",
  chargepoint: "ChargePoint",
  globalhealthcareexchangeinc: "GHX",
  legion: "Legion",
  madisonlogicinc: "Madison Logic",
  modulrfinance: "Modulr",
  acurussolutions: "Acurus Solutions",
  bluevineindia: "Bluevine India",
  globalli: "Globalli",
  hginsights: "HG Insights",
  litmos: "Litmos",
  yext: "Yext",
  dunnhumby: "dunnhumby",
  ashfieldadvisory: "Inizio Ignite",
  bottomlinetechnologies: "Bottomline",
  commerceiq: "CommerceIQ",
  ivalua: "Ivalua",
  airtrunk: "AirTrunk",
  bayasystems: "Baya Systems",
  brandtechplus: "Brandtech+",
  britive: "Britive",
  clearviewhealthcarepartners: "ClearView Healthcare Partners",
  codalinc: "Codal",
  codeandtheory: "Code and Theory",
  convera: "Convera",
  ethernovia: "Ethernovia",
  knowbe4: "KnowBe4",
  nexla: "Nexla",
  skillzinc: "Skillz",
  appviewx: "AppViewX",
  conviva: "Conviva",
  definitivehcindia: "Definitive Healthcare India",
  disco: "DISCO",
  harnessinc: "Harness",
  neweratech: "New Era Technology",
  arcanaanalytics: "Arcana Analytics",
  flexport: "Flexport",
  togetherai: "Together AI",
  earnin: "EarnIn",
  "6sense": "6sense",
  armorcode: "ArmorCode",
  cordance: "Cordance",
  falconx: "FalconX",
  gruve: "Gruve",
  precisionaq: "Precision AQ",
  woolpert: "Woolpert",
  mitratech: "Mitratech",
  abacusinsights: "Abacus Insights",
  singlestore: "SingleStore",
  quberesearchandtechnologies: "Qube Research & Technologies",
  inizio: "Inizio",
  atariinc: "Atari",
  bitwarden: "Bitwarden",
  blackduck: "Black Duck Software",
  blenheimchalcotindia: "Blenheim Chalcot India",
  crunchyroll: "Crunchyroll",
  highmetric: "NewRocket",
  innophaseiot: "InnoPhase IoT",
  komodohealth: "Komodo Health",
  metropolis: "Metropolis",
  epickids: "Epic Kids",
  jumio: "Jumio",
  superapp: "SuperApp",
  eudia: "Eudia",
  acumen: "Acumen",
  avathon: "Avathon",
  azuritypharmaceuticalsindia: "Azurity Pharmaceuticals India",
  billtrust1: "Billtrust India",
  cannondesign: "CannonDesign",
  chainguard: "Chainguard",
  clinchoice: "ClinChoice",
  digicert: "DigiCert",
  jamf: "Jamf",
  justanswer: "Pearl",
  lynxanalytics: "Lynx Analytics",
  micoworks: "Mico",
  minio: "MinIO",
  momentumfinancialservicesgroup: "Momentum Financial Services Group",
  northpointtechnology: "North Point Technology",
  gallup: "Gallup",
  fourkites: "FourKites",
  boomilp: "Boomi",
  sezzle: "Sezzle",
  cleoindia: "Cleo India",
  currenciesdirect: "Redpin",
  dragos: "Dragos",
  encora10: "Coforge",
  endorlabs: "Endor Labs",
  episodesix: "Episode Six",
  equalexperts: "Equal Experts",
  feverup: "Fever",
  formativgroup: "FormativGroup",
  gatherai: "Gather AI",
  jensenhughes: "Jensen Hughes",
  mastercontrol: "MasterControl",
  meltplan: "Meltplan",
  neo4j: "Neo4j",
  ionq: "IonQ",
  payoneer: "Payoneer",
  oliverseapac: "OLIVER APAC",
  valtech: "Valtech",
  smartsheet: "Smartsheet",
  sonicwall: "SonicWall",
  orioninnovation: "Orion Innovation",
  picoquantitativetrading: "Pico",
  onetrust: "OneTrust",
  openfx: "OpenFX",
  spauldingridge: "Spaulding Ridge",
  tide: "Tide",
  studycontractors: "Study.com",
  veeamsoftware: "Veeam Software",
  syndigo: "Syndigo",
  truecaller: "Truecaller",
  redwoodsoftware: "Redwood Software",
  twinhealth: "Twin Health",
  roboyo: "Roboyo",
  particle41llc: "Particle41",
  pay2dc: "PayPay India",
  tracelinkinc: "TraceLink",
  vaynermedia: "VaynerMedia",
  precisionmedicinegroup: "Precision Medicine Group",
  sentinellabs: "SentinelOne",
  prodigal: "Prodigal",
  techholding: "Tech Holding",
  oportun: "Oportun",
  opswat: "OPSWAT",
  reltio: "Reltio",
  sambanovasystems: "SambaNova",
  entrupy: "Entrupy",
  "ashby:hirehangar": "Hire Hangar",
  greenlandinvestmentmanagement: "Greenland Investment Management",
  agency: "Meridial",
  vmlenterprisesolutions: "VML Enterprise Solutions",
  wundermanthompson: "VML",
  flix: "Flix",
  insurityindia: "Insurity India",
  stage: "KKR",
  winhomeinspection: "WIN Home Inspection",
  "lever:highstreetit": "Highstreet IT",
  cclfg: "Connor, Clark & Lunn",
  "lever:velaura": "Velaura",
  livecareer: "BOLD",
  zocdoc: "Zocdoc",
  solarwinds: "SolarWinds",
  zinnov: "Zinnov",
  rzr: "RZR Global",
  zafinlabsamericasinc: "Zafin",
  veramed: "Veramed",
  wizinc: "Wiz",
  "workable:fuku": "Fuku",
  saucelabs: "Sauce Labs",
  zoominfo: "ZoomInfo",
  zoomrx: "ZoomRx",
  invoicecloud: "InvoiceCloud",
  logicmonitor: "LogicMonitor",
  saigroup: "SAIGroup",
  workatbackbase: "Backbase",
  zinier: "Zinier",
  putnamassociatesllc: "Putnam Associates",
  sonymusicentertainment: "Sony Music",
  wekatest: "WEKA",
  zinnia: "Zinnia",
  abacus: "ABACUS",
  apexit: "ApexIT",
  emergenceai: "Emergence AI",
  firy: "FIRY",
  gokenamericallc: "Goken",
  microsoftcorporation: "Microsoft AI",
  pfm: "Precision for Medicine",
  phdata: "phData",
  platformscience: "Platform Science",
  plume: "Plume",
  sohohouseco: "Soho House",
  starrez: "StarRez",
  taboola: "Taboola",
  "lever:100ms": "100ms",
  britishasiantrust: "British Asian Trust",
  cscale: "CScale",
  fanaticscommerce: "Fanatics Commerce",
  roku: "Roku",
  schrdinger: "Schrödinger",
  showpad: "Showpad",
  teachforall: "Teach For All",
  theknotworldwide: "The Knot Worldwide",
  "workable:raydar": "Raydar",
  lincolninternational: "Lincoln International",
  mfsgtechnologiesindia: "MFSG Technologies",
  monsterenergyapac: "Monster Energy APAC",
  optiverus: "Optiver",
  plative: "Plative",
  recordedfuture: "Recorded Future",
  rhombuspower: "Rhombus Power",
  "rhythmx-ai": "RhythmX AI",
  southstarcareers: "South Star Software",
  stockx: "StockX",
  suki: "Suki",
  sureify: "Sureify",
  taketwo: "Take-Two Interactive",
  techgrovebybanyansoftware: "TechGrove by Banyan Software",
  vectranetworks: "Vectra",
  vonage: "Vonage",
  xendit: "Xendit",
  zyngacareers: "Zynga",
  "ashby:terac": "Terac",
  hearcomin: "hear.com India",
  kulficollective: "Kulfi Collective",
  prathaminternational: "Pratham International",
  preciselyinternationaljobs: "Precisely",
  quantium: "Quantium",
  rtbhouse: "RTB House",
  securly13: "Securly",
  simpplr: "Simpplr",
  starburst: "Starburst",
  talkdesk2: "Talkdesk",
  triplelift: "TripleLift",
  yipitdata: "YipitData",
  yugabyte: "YugabyteDB",
};
export const maxBoards = 1000;
export const providers = {
  unstop: "Unstop",
  himalayas: "Himalayas",
  amazon: "Amazon Jobs",
  greenhouse: "Greenhouse",
  lever: "Lever",
  ashby: "Ashby",
  workable: "Workable",
  smartrecruiters: "SmartRecruiters",
  recruitee: "Recruitee",
};
export const payPeriods = {
  year: "Annual",
  month: "Monthly",
  week: "Weekly",
  day: "Daily",
  hour: "Hourly",
};
export const postingWindows = {
  1: "Past 24 hours",
  7: "Past week",
  30: "Past 30 days",
  90: "Past 90 days",
};
export const validWindow = (value) => typeof value === "string" && Object.hasOwn(postingWindows, value);
export const boardPattern =
  /^(greenhouse|lever|ashby|workable|smartrecruiters|recruitee):[a-z0-9][a-z0-9_-]{0,46}$/;
// Accept only recognized public careers hosts. Keep just the board key,
// never a pasted query string, referral token or user-supplied endpoint.
export function boardFromInput(value) {
  let key = trim(value).toLowerCase();
  if (key.startsWith("https://")) {
    let url;
    try {
      url = new URL(key);
    } catch {
      return "";
    }
    if (url.port || url.username || url.password) return "";
    const vendor = {
      "boards.greenhouse.io": "greenhouse",
      "job-boards.greenhouse.io": "greenhouse",
      "jobs.lever.co": "lever",
      "jobs.ashbyhq.com": "ashby",
      "apply.workable.com": "workable",
      "jobs.smartrecruiters.com": "smartrecruiters",
      "careers.smartrecruiters.com": "smartrecruiters",
    }[url.hostname];
    const slug = url.pathname.split("/")[1];
    const site = /^([a-z0-9][a-z0-9-]{0,46})\.recruitee\.com$/.exec(url.hostname);
    if (site) key = "recruitee:" + site[1];
    else {
      if (!vendor || !slug || (vendor === "workable" && slug === "j")) return "";
      key = vendor + ":" + slug;
    }
  }
  const short = key.replace(/^greenhouse:/, "");
  if (Object.hasOwn(boards, short)) return short;
  return boardPattern.test(key) ? key : "";
}
export const initialPrefs = {
  role: "",
  location: "",
  mode: "",
  type: "",
  start: "",
  confirmedStart: false,
  inApp: false,
  boardVersion: 7,
  graduation: "",
  postedWithin: "",
  company: "",
  terms: "",
  minPay: "",
  payPeriod: "year",
  currency: "INR",
  sources: Object.keys(boards),
};
export const initialProfile = {
  name: "",
  email: "",
  phone: "",
  city: "",
  github: "",
  linkedin: "",
  website: "",
  summary: "",
  skills: "",
  experience: "",
  education: "",
  answers: [],
};
// Questions most application forms ask. Each person answers them once, in their
// own words. A pattern only ever reuses the answer to that same question.
const yesNo = ["Yes", "No"];
export const commonQuestions = [
  {
    id: "country",
    question: "Country you live in",
    placeholder: "India",
    test: /^(?:country|location country|country of residence|(?:what is your )?(?:current )?country(?: of residence)?|(?:which|what) country (?:are you|do you) (?:currently )?(?:live|reside|living|residing|located|based)(?: in)?)$/,
  },
  {
    id: "company",
    question: "Current company",
    placeholder: "Your employer or college",
    test: /^(?:(?:name of )?(?:your )?(?:current|present|most recent|current (?:or )?(?:most recent|previous|last)) (?:company|employer|organi[sz]ation|firm)(?: is)?(?: name)?(?: you (?:re|are) part of)?|company name)$/,
  },
  {
    id: "title",
    question: "Current job title",
    placeholder: "Student, Sales manager…",
    test: /^(?:your )?(?:current|present|most recent|current (?:or )?(?:most recent|previous|last)) (?:job )?(?:title|role|designation|position)$/,
  },
  {
    id: "notice",
    question: "Notice period",
    placeholder: "Immediate, 30 days…",
    test: /^(?:what is your |your )?(?:current (?:company )?|official )?notice period(?: with your current (?:employer|company))?(?: (?:in|number of) days| days| (?:or )?availability)?$|^how (?:many days|long) is your (?:current |official )?notice period$/,
  },
  {
    id: "start",
    question: "Earliest start date",
    placeholder: "Immediately, 1 August…",
    test: /^(?:what is |please (?:indicate|mention|share) )?(?:your )?(?:earliest |expected |preferred |tentative )?(?:possible |available )?(?:start|joining) date(?: or notice period(?: required)?)?$|^(?:when|how soon) (?:(?:can|could|would|are) you|you can) (?:be )?(?:able to |available to )?(?:start|join)(?: (?:us|work(?:ing)?))?(?: if (?:selected|shortlisted|hired|offered(?: the (?:job|role|position))?))?$/,
  },
  {
    id: "pin",
    question: "PIN or ZIP code",
    placeholder: "411001",
    test: /^(?:what is your |your )?(?:home |current )?(?:pin|zip|postal|postcode|zip postal|zip or postal|pin zip)(?: code)?$/,
  },
  {
    id: "years",
    question: "Total years of experience",
    placeholder: "0, 2, 10…",
    test: /^(?:how many |what (?:is|are) your |your )?(?:total )?(?:(?:number of )?years of (?:total |relevant |professional |work )*experience|(?:total |relevant |work )*experience in years)(?: do you have)?$/,
  },
  {
    id: "ctc",
    question: "Current CTC",
    placeholder: "6 LPA",
    amount: true,
    test: /^(?!(?:are|is|do|does|did|have|would|will|can|if|why)\b)(?!.*\b(?:expect\w*|desired|target|next|hike|notice)\b)(?=.*\b(?:current|present|last|previous)\b).*\b(?:ctc|salary|compensation|remuneration)\b/,
  },
  {
    id: "expected",
    question: "Expected CTC",
    placeholder: "8 LPA",
    amount: true,
    test: /^(?!(?:are|is|do|does|did|have|would|will|can|if|why)\b)(?!.*\b(?:current|present|last|previous|notice|minimum|below|hike)\b)(?=.*\b(?:expect\w*|desired|target)\b).*\b(?:ctc|salary|compensation|remuneration)\b/,
  },
  {
    id: "source",
    question: "How did you hear about this job?",
    placeholder: "Company website",
    test: /^how did you (?:first )?(?:hear|learn|find out) about (?:us|(?:this|the) (?:job|role|position|opportunity|opening)|[a-z0-9]+)(?: select all that apply)?$/,
  },
  {
    id: "former",
    question: "Have you worked for an employer you’re applying to?",
    options: [["No", "No, unless my profile names them"]],
    employer: true,
    test: /^(?:(?:do you currently or |are you currently or )?have you (?:ever |previously )*(?:worked|been employed) (?:at|for|by)|are you a (?:current|former|previous)(?: or (?:current|former|previous))? employee (?:of|at)) (?:.+)$/,
  },
  {
    id: "authorized",
    question: "Can you legally work in the country you live in?",
    options: yesNo,
    local: true,
    // "Able to work from our office" is about commuting, never about permission.
    test: /^(?!.*\b(?:sponsor\w*|not|without|unable|office|onsite|on site|hybrid|remote\w*|days?|week\w*|shifts?|hours?|nights?)\b).*\b(?:(?:authori[sz]ed|eligible|right|permitted) to work|legally (?:able|allowed) to work)\b/,
  },
  {
    id: "sponsorship",
    question: "Do you need visa sponsorship to work in the country you live in?",
    options: yesNo,
    local: true,
    test: /^(?!.*\b(?:without|not require|authori[sz]ed|eligible)\b).*\b(?:require|need)\b.*\bsponsorship\b/,
  },
  {
    id: "college",
    question: "College or university",
    placeholder: "Name of your college",
    test: /^(?:(?:name of )?(?:your )?(?:graduation |undergraduate |current )?(?:college|university|institute|school)(?: (?:or )?(?:college|university|institute))?(?: name)?|campus (?:details|name))$/,
  },
  {
    id: "degree",
    question: "Degree",
    placeholder: "B.Tech Computer Engineering",
    test: /^(?:(?:what is )?(?:your )?(?:highest |current )?(?:level of )?(?:degree|qualification|education(?:al)? qualification)s?)$/,
  },
  {
    id: "graduation",
    question: "Graduation year",
    placeholder: "2027",
    test: /^(?:what is )?(?:your )?(?:expected )?(?:graduation year|year of (?:graduation|passing)|passing (?:out )?year|graduating year)$/,
  },
  {
    id: "relocate",
    question: "Would you relocate for a job?",
    options: yesNo,
    test: /^(?!.*\b(?:assistance|package|support|not (?:willing|open|able|ready|comfortable))\b).*\b(?:willing|open|able|ready|comfortable|ok|okay|prepared|would you)\b.*\brelocat\w*/,
  },
  {
    id: "office",
    question: "Can you work from an office?",
    options: yesNo,
    office: true,
    test: /^(?!.*\b(?:relocat\w*|why|how|not|nights?|shifts?|travel\w*)\b)(?=.*\b(?:comfortable|willing|able|open|ok|okay|available|commit|can you)\b).*\b(?:office|onsite|on site|in person|hybrid)\b/,
  },
  {
    id: "relatives",
    question: "Do you have family working at companies you apply to?",
    options: [["No", "No"]],
    test: /\b(?:relatives?|family members?)\b.*\b(?:employed|work\w*|relationships?|at|by)\b/,
  },
  {
    id: "restricted",
    question: "Does a non-compete or other job agreement limit you?",
    options: yesNo,
    test: /^(?:are|do|have)\b.*\b(?:non competes?|noncompetes?|post employment restrictions?|restrictive covenants?)\b/,
  },
  {
    id: "adult",
    question: "Are you 18 or older?",
    options: yesNo,
    test: /^(?:are you|i am)\b.*\b18\b.*\b(?:age|old|older|over|above)\b|^are you (?:over|above|at least) 18$/,
  },
  {
    id: "gender",
    question: "Gender, only when a form requires it",
    options: ["Male", "Female", "Non-binary"],
    needed: true,
    test: /^(?:what is )?(?:your )?gender(?: identity)?(?: select one)?$/,
  },
];
const abroad =
  /\b(?:united states|u s|us|usa|america|canada|uk|united kingdom|eu|europe|european union|germany|france|netherlands|ireland|poland|spain|singapore|australia|new zealand|japan|china|uae|united arab emirates|dubai|israel|mexico|brazil|philippines|malaysia|india)\b/g;
// Whether someone's own profile names this employer.
export function workedFor(profile, company) {
  const employer = normalized(company);
  const current = profile.answers?.find((a) => a?.id === "common-company")?.answer;
  const past = normalized([profile.experience, profile.summary, current].map(trim).join(" "));
  return !!employer && past.includes(employer);
}
// Rupees a year, when the words are clear. "8 LPA" and "8,00,000" are equal.
function rupees(answer) {
  const found = /^(?:inr|rs\.?|₹)?\s*([\d,]+(?:\.\d+)?)\s*(lpa|lakhs?(?: per annum| p\.?a\.?)?|lacs?|l|cr|crores?)?\.?$/i.exec(
    trim(answer),
  );
  if (!found) return /^(?:none|nil|na|n\/a|not applicable|fresher)$/i.test(trim(answer)) ? 0 : NaN;
  const n = Number(found[1].replaceAll(",", ""));
  if (found[2]) return Math.round(n * (/^c/i.test(found[2]) ? 1e7 : 1e5));
  return n === 0 || n >= 10_000 ? n : NaN;
}
export function days(answer) {
  const text = normalized(answer);
  if (/^(?:immediate(?:ly)?|now|none|nil|no notice(?: period)?|0)\b/.test(text)) return 0;
  const found = /^(\d{1,3})(?: (days?|weeks?|months?))?$/.exec(text);
  return found ? found[1] * ({ w: 7, m: 30 }[found[2]?.[0]] || 1) : NaN;
}
// The same answer in the unit this question asks for. Returns nothing when it
// can't be converted for certain, so the person is asked instead.
function inUnits(q, text, answer, number) {
  const say = (n) => (Number.isFinite(n) ? String(n) : "");
  if (q.id === "notice") return number || /\bdays\b/.test(text) ? say(days(answer)) : answer;
  if (q.id === "years" && number) return say(Number(answer.match(/^\d+(?:\.\d+)?/)?.[0] ?? NaN));
  if (!q.amount) return answer;
  if (/\b(?:usd|dollars?|eur|euros?|gbp|pounds?|sgd|aed)\b/.test(text)) return "";
  const yearly = rupees(answer);
  // A split into fixed pay, bonus and shares isn't something a total answers.
  if (q.id === "ctc" && yearly !== 0 && /\b(?:break ?up|breakdown|fixed|variable|esops?|separately)\b/.test(text))
    return "";
  if (/\b(?:monthly|per month|in hand)\b/.test(text)) return say(Math.round(yearly / 12));
  if (/\b(?:lpa|lakhs?|lacs?)\b/.test(text)) return say(yearly / 1e5);
  return number || /\b(?:inr|rupees?|rs)\b/.test(text) ? say(yearly) : answer;
}
export function commonAnswer(label, profile, { number = false, required = true } = {}) {
  const whole = normalized(label.replace(/[’']s\b/g, " is"));
  const text = whole.replace(/ without (?:the need for |needing |any |visa |employer |employment )*sponsorship\b/, "");
  const both = text !== whole;
  const found = commonQuestions.filter((q) => q.test.test(text));
  if (found.length !== 1) return "";
  const [q] = found;
  const saved = (id) => trim(profile.answers?.find((a) => a?.id === "common-" + id)?.answer);
  // Permission to work is only known for the person's own country.
  if (q.local) {
    const country = normalized(saved("country"));
    if (!country || !profile.local) return "";
    if ((text.match(abroad) || []).some((name) => name !== country)) return "";
  }
  if (q.employer) {
    // Only about this employer, and only when the profile doesn't mention them.
    const employer = normalized(profile.employer);
    if (employer.length < 3 || !(" " + text + " ").includes(" " + employer + " ")) return "";
    if (workedFor(profile, employer)) return "";
  }
  // "Authorized without sponsorship" asks two things, so both must be settled.
  if (both && (q.id !== "authorized" || saved("sponsorship") !== "No")) return "";
  if (q.needed && !required) return "";
  let answer = saved(q.id);
  // Someone free to start at once has no notice to serve, and the reverse.
  if (!answer && q.id === "start" && days(saved("notice")) === 0) answer = "Immediately";
  if (!answer && q.id === "notice" && days(saved("start")) === 0) answer = "Immediate";
  // "Based in Pune or open to moving?" isn't settled by not wanting to move.
  if (q.id === "relocate" && answer === "No" && /\b(?:based|located|live|living)\b/.test(text)) return "";
  // An office in another city also means moving there.
  if (q.office && answer === "Yes" && !profile.near && saved("relocate") !== "Yes") return "";
  return answer && inUnits(q, text, answer, number);
}
export const blank = (profile = {}, prefs = {}) => ({
  profile: { ...initialProfile, ...profile },
  prefs: { ...initialPrefs, ...prefs },
  tracks: [],
  passed: [],
  jobView: "cards",
  searches: [],
  routines: [],
  notices: [],
  letters: [],
  tourDismissed: false,
});
export const trim = (value) => String(value ?? "").trim();
export const parts = (value) =>
  trim(value)
    .split(/[,;\n]/)
    .map(trim)
    .filter(Boolean);
export const initials = (value) =>
  trim(value)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => Array.from(w)[0])
    .join("")
    .toUpperCase();
export const uid = () => crypto.randomUUID();
export function webLink(value) {
  try {
    const url = new URL(trim(value));
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return "";
    return url.href;
  } catch {
    return "";
  }
}
export function canonical(value) {
  if (!webLink(value)) return "";
  const url = new URL(value);
  for (const key of [...url.searchParams.keys()])
    if (/^(?:utm_|ref$|tracking|gh_src|source$|trk$)/i.test(key)) url.searchParams.delete(key);
  url.hash = "";
  url.searchParams.sort();
  return url.href.replace(/\/$/, "");
}
// Employers often syndicate the same internship to several boards or
// reissue an ID. Group only when the employer, role and location all match.
// A single title alone is never an identity for a posting.
export function openingKey(job) {
  if (!job.company || !job.location || !job.title) return "";
  const employer = normalized(job.company)
    .replace(/\b(?:pvt|private|ltd|limited|inc|llc|llp|incorporated)\b/g, "")
    .replace(/\s+/g, "");
  const region = cityName(job.location)
    .replace(/\b(?:remote|work from home|on site|hybrid)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const place = region.replace(/\s+india$/, "").trim() || region;
  const role = normalized(job.title).replace(/\binternships?\b/g, "intern");
  if (!employer || !role || !place) return "";
  return JSON.stringify([employer, role, place, job.type || ""]);
}
export function sameJob(a, b) {
  return !!(
    (a.id && a.id === b.id) ||
    (openingKey(a) && openingKey(a) === openingKey(b)) ||
    (a.url && b.url && canonical(a.url) && canonical(a.url) === canonical(b.url))
  );
}
export function uniqueJobs(items) {
  const ids = new Set(),
    keys = new Set(),
    urls = new Set();
  return items.filter((job) => {
    const url = canonical(job.url);
    const key = openingKey(job);
    if (ids.has(job.id) || (url && urls.has(url)) || (key && keys.has(key))) return false;
    if (key) keys.add(key);
    ids.add(job.id);
    if (url) urls.add(url);
    return true;
  });
}
export const normalized = (s) =>
  trim(s)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}+#]+/gu, " ")
    .trim();
const contains = (text, word) => normalized(text).includes(normalized(word));
const mentionsSkill = (job, skill) =>
  (" " + normalized([job.skills, job.description, job.title].join(" ")) + " ").includes(
    " " + normalized(skill) + " ",
  );
// Match locations employers commonly publish without a country name. Match
// whole words so e.g. "India" never includes Indiana or Indianapolis.
const cityName = (s) =>
  normalized(s)
    .replace(/\bbangalore\b/g, "bengaluru")
    .replace(/\bgurgaon\b/g, "gurugram")
    .replace(/\bbombay\b/g, "mumbai");
const inIndia =
  /\b(india|bengaluru|pune|gurugram|delhi|noida|chennai|mumbai|kolkata|ahmedabad|kochi|coimbatore|jaipur|indore|chandigarh|nagpur|lucknow|surat|bhubaneswar|vadodara|trivandrum|thiruvananthapuram|mysuru|mohali|maharashtra|karnataka|tamil nadu|telangana|haryana|uttar pradesh|kerala|gujarat)\b/;
export function matchesLocation(place, query) {
  const text = cityName(place);
  const target = cityName(query);
  if (!target) return false;
  if (target === "india") {
    if (inIndia.test(text)) return true;
    return /\bhyderabad\b/.test(text) && !/\b(pakistan|sindh)\b/.test(text);
  }
  return (" " + text + " ").includes(" " + target + " ");
}
export const validMonth = (s) => /^20\d\d-(0[1-9]|1[0-2])$/.test(s);
export const monthName = (s) =>
  validMonth(s)
    ? new Date(s + "-01T12:00:00").toLocaleDateString("en", { month: "short", year: "numeric" })
    : "";
export function searchFromUrl(prefs, search) {
  const params = new URLSearchParams(search);
  const next = { ...prefs };
  if (params.has("type") && ["", ...jobTypes].includes(params.get("type"))) next.type = params.get("type");
  if (arrangements.includes(params.get("mode"))) next.mode = params.get("mode");
  if (validWindow(params.get("postedWithin"))) next.postedWithin = params.get("postedWithin");
  if (params.get("inApp") === "1") next.inApp = true;
  if (params.has("location")) next.location = trim(params.get("location")).slice(0, 120);
  if (params.has("role")) next.role = trim(params.get("role")).slice(0, 160);
  if (validMonth(params.get("start"))) next.start = params.get("start");
  if (/^20\d{2}$/.test(params.get("graduation"))) next.graduation = params.get("graduation");
  return next;
}
// Compare title words, not arbitrary substrings, company names or skills.
// Keep common variants close to their profession. Never guess a role from
// experience, the employer's industry or a passing mention in the body.
const officers = {
  e: "executive",
  o: "operating",
  f: "finance",
  t: "technology",
  m: "marketing",
  i: "information",
};
const vices = { a: "assistant ", e: "executive ", s: "senior " };
const deputies = { a: "assistant ", d: "deputy " };
const sellers = { a: "associate", e: "executive", m: "manager" };
// A search reads the same few thousand titles many times over.
function remember(read) {
  const known = new Map();
  return (value) => {
    let found = known.get(value);
    if (found === undefined) {
      if (known.size >= 40_000) known.clear();
      known.set(value, (found = read(value)));
    }
    return found;
  };
}
const titleTerms = remember((value) =>
  normalized(value)
    .replace(/\bc([eoftmi])o\b/g, (_, area) => `chief ${officers[area]} officer`)
    .replace(/\bchro\b/g, "chief hr officer")
    .replace(/\bcofounder\b/g, "co founder")
    .replace(/\b([aes]?)vp\b/g, (_, rank) => (vices[rank] || "") + "vice president")
    .replace(/\b([ad]?)gm\b/g, (_, rank) => (deputies[rank] || "") + "general manager")
    .replace(/\bbd([aem])\b/g, (_, level) => "business development " + sellers[level])
    .replace(/\btele ?(?:callers?|calling|sales)\b/g, "telecaller")
    .replace(/\b(?:administrators?|administrati(?:on|ve))\b/g, "admin")
    .replace(/\bdirectors\b/g, "director")
    .replace(/\b(swe|sde)\b/g, "software engineer")
    .replace(/\bsoftware (?:development )?developers?\b/g, "software engineer")
    .replace(/\bsoftware development\b/g, "software engineer")
    .replace(/\bengineer(?:ing|s)\b/g, "engineer")
    // "Web Development Internship" is a web developer role. Business, sales
    // and learning development are different professions.
    .replace(
      /(?<!\b(?:business|sales|corporate|learning|talent|people|curriculum|property|estate|organi[sz]ational|leadership|community|partnership) )\b(?:developers?|development)\b/g,
      "developer",
    )
    .replace(/\b(?:analysts|analytics|analysis)\b/g, "analyst")
    .replace(/\b(?:scientists?|sciences?)\b/g, "scientist")
    .replace(/\b(?:managers|management)\b/g, "manager")
    .replace(/\b(internships?|interns)\b/g, "intern")
    .replace(/\bfinancial\b/g, "finance")
    .replace(/\bnurs(?:es|ing)\b/g, "nurse")
    .replace(/\bteach(?:ers?|ing)\b/g, "teacher")
    .replace(/\brecruit(?:ers?|ing|ment)\b/g, "recruiter")
    .replace(/\bdesign(?:ers?|ing)\b/g, "design")
    .replace(/\b(front|back) end\b/g, "$1end")
    .replace(/\bfullstack\b/g, "full stack")
    .replace(/\bartificial intelligence\b/g, "ai")
    .replace(/\bmachine learning\b/g, "ml")
    .replace(/\bhuman resources?\b/g, "hr")
    // Someone who drives for a living isn't looking for kernel drivers.
    .replace(/\bdrivers?\b/g, (word, at, title) =>
      /\b(engineer|developer|kernel|firmware)\b/.test(title) ? "devicedriver" : "driver",
    ),
);
// Where a title sits in a company: 0 entry, 1 supports a leader, 2 individual,
// 3 manager, 4 leader. "Head of Sales" and "Sales Director" are both leaders.
// An assistant to the CEO or a Founder's Office intern is not.
const level = remember((terms) => {
  if (
    /\b(executive|personal|admin) assistant\b|\bassistant to\b|\bsecretary to\b|\b(founders?|officer|president|director)( s)? office\b/.test(
      terms,
    )
  )
    return 1;
  if (/\b(intern|trainee|freshers?|apprentice)\b/.test(terms)) return 0;
  if (
    /\bchief (\w+ )?officer\b|\bchief of staff\b|\b(president|director|founder|managing partner|(?<!\b(?:assistant|deputy) )general manager|(country|regional) head)\b|\bhead\b(?! (chef|concierge|cook|nurse|teacher|coach))|\bboard member\b/.test(
      terms,
    )
  )
    return 4;
  if (/\b(manager|lead|leader|principal|supervisor|chief|head)\b/.test(terms)) return 3;
  return 2;
});
const joining = new Set(["of", "the", "and", "for", "in", "a"]);
const wordsOf = (terms) => {
  const all = terms.split(" ");
  const kept = all.filter((word) => !joining.has(word));
  return kept.length ? kept : all;
};
export function matchingRole(job, role) {
  if (!trim(role)) return true;
  const title = titleTerms(job.title);
  const words = new Set(title.split(" "));
  if (job.type === "Internship") words.add("intern");
  return parts(role).some((option) => {
    const terms = titleTerms(option);
    if (!terms) return false;
    const wanted = wordsOf(terms);
    if (level(terms) === 4 && level(title) === 1) return false;
    // Employers use developer and engineer interchangeably once the field is
    // named. Either word alone stays literal, so civil engineers never match.
    const field = wanted.some((word) => !builder.includes(word) && !levels.has(word));
    return wanted.every(
      (word) => words.has(word) || (field && builder.includes(word) && builder.some((b) => words.has(b))),
    );
  });
}
const builder = ["developer", "engineer"];
const levels = new Set("intern trainee junior senior sr jr lead staff principal associate graduate".split(" "));

// Neighbouring titles for a search with few exact results. Each family needs
// a word for the field and, where the field alone is ambiguous, a job noun.
const commercial =
  /\b(sales|marketing|recruiter|talent|account|business|customer|support|success|content|writer|finance|legal|manager|design)\b/;
const families = [
  {
    field:
      /\b(software|frontend|backend|full stack|web|mobile|app|android|ios|flutter|react|angular|vue|node|nodejs|javascript|typescript|java|python|golang|ruby|rust|php|net|dotnet|kotlin|swift|c\+\+|c#|devops|sre|cloud|programmer|embedded|qa|sdet|automation|api|platform|django|spring|mern|wordpress|coding)\b/,
    noun: /\b(developer|engineer|programmer|intern|architect|sdet|sre|devops|qa|tester|trainee)\b/,
    not: commercial,
  },
  {
    field:
      /\b(technology|information) officer\b|\b(engineer|software|technology|it) (manager|director|head|vice president)\b|\b(director|head|vice president|manager)( of)? (engineer|software|technology|it)\b/,
  },
  {
    field:
      /\b(data|ml|ai|bi|nlp|business intelligence|business analyst|product analyst|computer vision|deep learning|generative|llm|statistic\w*)\b/,
    noun: /\b(developer|engineer|analyst|scientist|research\w*|intern|architect|trainee)\b/,
    not: /\b(sales|marketing|recruiter|account|customer|support|content|writer|legal|entry|center|centre|professor|full stack)\b/,
  },
  {
    field: /\b(design|ui|ux|graphics?|illustrator|animator|animation|visual|figma)\b/,
    not: /\b(engineer|highway|roads?|bridge|railway|structural|civil|mechanical|electrical|cad|marine|ports?|airports?|vehicles?|interiors?)\b/,
  },
  { field: /\b(interiors?|architectural|landscape|furniture)\b/ },
  {
    field:
      /\b(marketing|marketer|seo|sem|social media|brand|branding|growth|content|copywriter|copywriting|communications?|public relations|campaigns?|advertising)\b/,
  },
  {
    field:
      /\b(sales|business development|account executive|account manager|key accounts?|lead generation|telecaller|partnerships?|relationship (manager|officer|executive|associate))\b/,
    not: /\bengineer\b/,
  },
  {
    field:
      /\b(bank|banker|banking|branch|loans?|credit|wealth|insurance|mortgage|underwrit\w+|claims|relationship (manager|officer|executive|associate))\b/,
    not: /\b(developer|scientist|software|data)\b/,
  },
  {
    field:
      /\b(finance|accountant|accounting|accounts|audit|auditor|tax|taxation|investment|equity|treasury|banking|payroll|bookkeeping)\b/,
  },
  { field: /\b(hr|recruiter|talent acquisition|people operations|human resource)\b/ },
  {
    field:
      /\b(product (manager|owner|intern|director|head)|associate product|scrum master|(program|project) (manager|director|lead|head|coordinator|planner)|(director|head)( of)? (product|program|project)s?)\b/,
  },
  {
    field:
      /\b(operations?|operating officer|supply chain|logistics|procurement|purchase|purchasing|sourcing|founders?( s)? office|strategy)\b/,
    not: /\b(developer|scientist|software|security operations?)\b/,
  },
  {
    field: /\b(consulting|manager consultant|business consultant|advisory|strategy|transformation)\b/,
    not: /\b(developer|engineer)\b/,
  },
  {
    field:
      /\b(warehouse|logistics|drivers?|delivery (associate|executive|partner|agent|boy)|courier|rider|picker|packer|loader|last mile|fleet|dispatch\w*|inventory|store ?keeper|transport\w*)\b/,
    not: /\b(engineer|software|developer|kernel|data)\b/,
  },
  {
    field: /\b(retail|store|shop|cashier|merchandis\w+|showroom|boutique)\b/,
    not: /\b(engineer|developer|scientist|analyst|store ?keeper)\b/,
  },
  { field: /\b(chef|cook|kitchen|culinary|commis|bakery|baker|pastry|steward\w*|halwai)\b/ },
  {
    field:
      /\b(hotels?|hospitality|resort|restaurant|waiter|waitress|f b|food beverage|barista|bartender|banquets?|guest|gsa|concierge|front (office|desk)|receptionist|housekeep\w*|room attendant|laundry|spa|butler)\b/,
    not: /\b(engineer|developer|sales|audit)\b/,
  },
  {
    field:
      /\b(admin|admin assistant|office (assistant|manager|coordinator|executive|associate|boy)|receptionist|secretary|clerk|clerical|data entry|front (office|desk)|back office|(executive|personal) assistant|telephone operator|typist)\b/,
    not: /\b(database|network|systems?|salesforce|cloud|linux|engineer|developer|company secretary)\b/,
  },
  {
    field:
      /\b(technician|electrician|mechanic|fitter|welder|plumber|carpenter|painter|machinist|cnc|maintenance|hvac|(machine|plant|crane) operator)\b/,
    not: /\b(software|developer|lab|laboratory|medical)\b/,
  },
  {
    field: /\b(security (guard|officer|supervisor|executive)|guard|loss prevention|surveillance|facilit(y|ies))\b/,
    not: /\b(engineer|information|cyber)\b/,
  },
  { field: /\b(travel|tours?|tourism|ticketing)\b/, not: /\b(engineer|developer)\b/ },
  {
    field: /\b(events?|conference|wedding|banquets?|celebrations)\b/,
    not: /\b(engineer|developer)\b/,
  },
  {
    field: /\b(customer|support|help desk|call cent(er|re)|contact cent(er|re)|bpo|voice process|client (relations|service)|telecaller)\b/,
    not: /\bengineer\b/,
  },
  { field: /\b(writer|writing|editor|editorial|journalist|reporter|news|content|copywriter)\b/, not: /\bvideo\b/ },
  {
    field: /\b(video|photo\w*|film|cinemat\w*|camera|videograph\w*|vfx|motion graphics?)\b/,
    not: /\b(engineer|developer|scientist)\b/,
  },
  { field: /\b(teacher|tutor|instructor|educator|faculty|lecturer|professor|curriculum|academic|school|trainer)\b/ },
  {
    field:
      /\b(nurse|doctor|physician|surgeon|clinical|medical|pharmacist|pharmacy|therapist|physio\w*|healthcare|hospital|patient|dentist|dental|radiolog\w*|patholog\w*|lab|laboratory|nutrition\w*|dietitian|caregiver)\b/,
    not: /\b(developer|software|spa)\b/,
  },
  { field: /\b(legal|law|lawyer|advocate|counsel|paralegal|compliance|company secretary|secretarial)\b/ },
  { field: /\b(social (work|worker|impact|sector)|ngo|csr|nonprofit|volunteer|fundrais\w+|community)\b/ },
  { field: /\b(government|public (policy|sector|affairs)|policy|civil service)\b/, not: /\bengineer\b/ },
  { field: /\b(real estate|property|leasing|broker|realtor)\b/, not: /\b(engineer|developer|scientist)\b/ },
  {
    field:
      /\b(civil|site engineer|construction|structural|quantity survey\w*|surveyor|geotechnical|bim|highways?|mep)\b/,
  },
  {
    field:
      /\b(mechanical|electrical|electronics|manufacturing|production|plant|cad|industrial|automobile|automotive|quality)\b/,
    not: /\b(software|developer|data|video|sre|cloud)\b/,
  },
  { field: /\b(freshers?|trainee|apprentice|entry level|graduate (engineer|program|programme|trainee)|early career)\b/ },
];
const familiesOf = remember((terms) => families.filter((f) => f.field.test(terms) && !f.not?.test(terms)));
const ranked = new Set(
  "chief officer executive president vice director head managing general manager deputy assistant founder co country regional board member global group".split(
    " ",
  ),
);
// A related role shares a profession, or for an unfamiliar title the employer
// uses the person's exact words. Higher scores share more of the title and sit
// closer in seniority, so a director sees leadership roles before others.
export function relatedRole(job, role, type) {
  const title = titleTerms(job.title) + (job.type === "Internship" ? " intern" : "");
  const words = new Set(title.split(" "));
  const rank = level(title);
  let best = null;
  for (const option of parts(role)) {
    const terms = titleTerms(option);
    if (!terms) continue;
    const wanted = wordsOf(terms);
    if (wanted.includes("intern") && !words.has("intern")) continue;
    const goal = level(terms);
    // Nobody looking to manage or lead wants an internship or a much junior
    // role, unless internships are what they asked for.
    if (type !== "Internship") {
      if (goal === 4 && rank < 3) continue;
      if (goal === 3 && rank < 2) continue;
    }
    const known = familiesOf(terms);
    // "Managing director" or "Country head" names a level, not a profession.
    const open = goal === 4 && !known.length && wanted.every((word) => ranked.has(word));
    const common = known.filter(
      (f) => f.field.test(title) && (!f.noun || f.noun.test(title)) && !f.not?.test(title),
    ).length;
    const near = known.length
      ? common > 0
      : open
        ? rank === 4
        : normalized(option).length > 2 && mentionsSkill(job, option);
    if (!near) continue;
    const shared = new Set(wanted.filter((word) => !levels.has(word) && words.has(word))).size;
    const score = 50 + shared * 4 + common * 2 - Math.abs(goal - rank) * 3;
    if (!best || score > best.score) best = { score, why: open ? "Similar level" : "Related role" };
  }
  return best;
}
// How many of someone's fields a title belongs to. It puts the closest work
// first in a search that no longer names a role.
export function affinity(job, role) {
  const title = titleTerms(job.title);
  const known = familiesOf(titleTerms(parts(role).join(" ")));
  return known.filter((f) => f.field.test(title) && !f.not?.test(title)).length;
}
// The same search, one step wider each time: first anywhere in the country and
// any workplace, then any role of the same type. Job type, companies, keywords
// and pay are never dropped.
export function widerSearches(q) {
  const inIndia = q.location && matchesLocation(q.location, "India");
  const open = { ...q, start: "", confirmedStart: false, mode: "", location: inIndia ? "India" : q.location };
  const steps = [open];
  if (q.role && q.type === "Internship") steps.push({ ...open, role: "" });
  let last = JSON.stringify(q);
  return steps.filter((step) => last !== (last = JSON.stringify(step)));
}
// Explain why a posting is close to a search it doesn't fully match. A detail
// the employer states is never overridden, only one they left out.
export function nearMatch(job, q, now = Date.now()) {
  const open = { ...q, role: "" };
  const why = [];
  if (q.mode && !job.mode) {
    open.mode = "";
    why.push("Workplace not listed");
  }
  // Internships are recognized from their title, so a missing type isn't one.
  if (q.type && q.type !== "Internship" && !job.type) {
    open.type = "";
    why.push("Job type not listed");
  }
  if (q.minPay && !job.pay?.length) {
    open.minPay = "";
    why.push("Pay not listed");
  }
  // Someone in Pune can take a remote role that is open across India.
  if (
    q.location &&
    job.mode === "Remote" &&
    !filterJob(job, { location: q.location }) &&
    matchesLocation(job.location, "India") &&
    parts(q.location).some((place) => matchesLocation(place, "India"))
  ) {
    open.location = "";
    why.push("Remote in India");
  }
  if (!filterJob(job, open, now)) return null;
  if (matchingRole(job, q.role)) return { why, score: 100 };
  const related = relatedRole(job, q.role, q.type);
  return related && { why: [related.why, ...why], score: related.score };
}
export function filterJob(job, q, now = Date.now()) {
  if (q.inApp && !portalTarget(job)) return false;
  if (q.confirmedStart && q.start && job.startMonth !== q.start) return false;
  if (q.graduation && job.requiredYear && q.graduation !== job.requiredYear) return false;
  if (validWindow(q.postedWithin)) {
    const age = now - new Date(job.posted).getTime();
    if (!job.posted || !Number.isFinite(age) || age < 0 || age > Number(q.postedWithin) * 86400000)
      return false;
  }
  if (!matchingRole(job, q.role)) return false;
  if (q.location && !parts(q.location).some((l) => matchesLocation(job.location, l))) return false;
  if (q.company && !parts(q.company).some((c) => contains(job.company, c))) return false;
  if (q.mode && q.mode !== job.mode) return false;
  if (q.type && q.type !== job.type) return false;
  if (q.minPay) {
    const period = q.payPeriod || "year";
    if (
      !job.pay?.some(
        (r) =>
          (r.period || (r.annual && "year")) === period &&
          r.max >= Number(q.minPay) &&
          r.currency === q.currency,
      )
    )
      return false;
  }
  if (
    q.terms &&
    !parts(q.terms).every((t) =>
      normalized(t).length <= 2
        ? mentionsSkill(job, t)
        : contains([job.title, job.description, job.skills].join(" "), t),
    )
  )
    return false;
  return true;
}
export function fit(job, profile, q) {
  const yes = [],
    check = [];
  if (q.start) {
    if (job.startMonth === q.start) yes.push("The posting mentions a " + monthName(q.start) + " start.");
    else if (job.startMonth)
      check.push(
        "Listed start is " + monthName(job.startMonth) + ". You prefer " + monthName(q.start) + ".",
      );
    else if (job.immediate) check.push("The employer asks for immediate availability.");
    else check.push("Confirm a " + monthName(q.start) + " start with the employer.");
  }
  if (job.requiredYear && q.graduation && q.graduation !== job.requiredYear)
    check.push(
      "Your graduation year is " + q.graduation + ". The employer requires " + job.requiredYear + ".",
    );
  else if (job.eligibility) check.push(job.eligibility);
  if (trim(q.role))
    (matchingRole(job, q.role) ? yes : check).push(
      matchingRole(job, q.role)
        ? "The title matches a role in your search."
        : "This role is outside your usual search.",
    );
  if (q.location)
    (filterJob(job, { location: q.location }) ? yes : check).push(
      filterJob(job, { location: q.location })
        ? `Location matches ${job.location}.`
        : `Check whether ${job.location || "the job location"} works for you.`,
    );
  for (const [key, label] of [
    ["mode", "work arrangement"],
    ["type", "job type"],
  ])
    if (q[key]) {
      if (job[key] === q[key]) yes.push(`${q[key]} matches your preferred ${label}.`);
      else
        check.push(
          job[key]
            ? `Listed as ${job[key].toLowerCase()}. You chose ${q[key].toLowerCase()}.`
            : `Confirm the ${label} with the employer.`,
        );
    }
  const skills = parts(profile.skills).filter((s) => mentionsSkill(job, s));
  if (skills.length) yes.push(`Listed skills you have added: ${skills.join(", ")}.`);
  const missing = parts(job.skills).filter(
    (s) => !parts(profile.skills).some((p) => normalized(p) === normalized(s)),
  );
  if (missing.length) check.push(`Not yet in your profile: ${missing.join(", ")}.`);
  if (q.minPay && !filterJob(job, { minPay: q.minPay, currency: q.currency, payPeriod: q.payPeriod }))
    check.push(`Verify your minimum of ${q.currency} ${q.minPay} per ${q.payPeriod || "year"}.`);
  if (q.terms && !filterJob(job, { terms: q.terms }))
    check.push("Some of your required keywords are missing from the listing.");
  return { yes, check };
}
export function makeTrack(job, stage = "Saved", now = new Date().toISOString()) {
  return { job, stage, created: now, updated: now, notes: "", reminder: "", history: [{ stage, at: now }] };
}
export function moveTrack(track, stage, now = new Date().toISOString()) {
  if (!stages.includes(stage) || stage === track.stage) return track;
  return { ...track, stage, updated: now, history: [{ stage, at: now }, ...track.history] };
}
export const plural = (n, word, more = word + "s") => `${n} ${n === 1 ? word : more}`;
export function notice(title, body, to = "home", now = new Date().toISOString()) {
  return { id: uid(), title, body, to, at: now, read: false };
}
export function applyNotice(state, item) {
  return { ...state, notices: [item, ...state.notices].slice(0, 200) };
}
// An address the employer printed in the posting for applicants. Addresses for
// complaints, accommodations or fraud reports are not for job seekers.
export function contactEmail(job) {
  if (job?.contact) return job.contact;
  const text = trim(job?.description);
  for (const found of text.matchAll(/[\w.+-]{1,64}@[a-z\d-]+(?:\.[a-z\d-]+)+/gi)) {
    const email = found[0].replace(/\.+$/, "").toLowerCase();
    const [name, domain] = email.split("@");
    if (/^(?:no-?reply|do-?not-?reply|privacy|legal|security|support|press|abuse|dpo|accommodations?|accessibility)/.test(name))
      continue;
    if (/^example\.|\.(?:example|test|invalid)$/.test(domain)) continue;
    const before = text.slice(Math.max(0, found.index - 170), found.index);
    const near = before + text.slice(found.index, found.index + 130);
    if (/accommodat|disabilit|accessib|fraud|scam|phish|imperson|legitimate|unsolicited|agenc|data protection|privacy|only (?:contact|email|reach)|official (?:email|domain)/i.test(near))
      continue;
    if (
      /^(?:careers?|jobs?|hr|hiring|talent|recruit\w*|people|resumes?|cv|apply|join\w*|work)\b/.test(name) ||
      /\b(?:apply|send|email|e-mail|mail|write|share|drop|contact|reach)\b/i.test(before)
    )
      return email;
  }
  return "";
}
export function applicationText(job, profile, inquiry = false) {
  const name = profile.name || "",
    company = job.company || "",
    title = job.title || "";
  const who = company ? `${company} team` : "Hiring team";
  const subject = inquiry
    ? title
      ? `Opportunities in ${title}`
      : company
        ? `Are you hiring at ${company}?`
        : "Upcoming opportunities"
    : title
      ? `Application for the ${title} role`
      : `Application to ${company || "your team"}`;
  const intro = inquiry
    ? `I’m looking for work${title ? " in " + title : ""} and wanted to ask you directly. Are you hiring${company ? " at " + company : ""} now, or do you expect to in the next few months?`
    : title
      ? `I’m applying for the ${title} role${company ? " at " + company : ""}.`
      : `I’d like to apply for a role${company ? " at " + company : " with you"}.`;
  const highlights = parts(profile.skills)
    .filter((s) => mentionsSkill(job, s))
    .slice(0, 4);
  const skills = highlights.length
    ? `Your posting mentions ${highlights.join(", ")}. I’ve got experience with ${highlights.length > 1 ? "those" : "that"}.`
    : "";
  const end = inquiry
    ? "If someone else looks after hiring, I’d be grateful if you could point me to them."
    : "If it looks like a match, I’m happy to talk whenever suits you.";
  return {
    subject,
    body: [`Hello ${who},`, intro, profile.summary, skills, end, `Thank you,${name ? "\n" + name : ""}`]
      .filter(Boolean)
      .join("\n\n"),
  };
}
export const emailKinds = [
  ["Inquiry", "Ask about openings"],
  ["Application", "Apply for a role"],
  ["Referral", "Ask for a referral"],
  ["Follow-up", "Follow up"],
  ["Thank you", "Say thank you"],
];
// "asha.rao@" is most likely Asha. "careers@" and "arao@" don't say.
export function firstName(email) {
  const [, name] = trim(email).match(/^([a-z]{3,20})[._][a-z]{2,}[^@]*@/i) || [];
  if (!name || /^(?:careers?|jobs?|hiring|talent|recruit\w*|human|people|team|info|contact|hello|support|admin|office|india|global|campus|work|join|apply|the)$/i.test(name))
    return "";
  return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
}
// The plain version of each email, for when no AI is connected.
export function emailText(job, profile, purpose, { to = "", earlier } = {}) {
  if (purpose === "Application" || purpose === "Inquiry")
    return applicationText(job, profile, purpose === "Inquiry");
  const { title, company } = job;
  const role = title ? `the ${title} role` : "";
  const at = company ? " at " + company : "";
  const hello = `Hello${firstName(to) ? " " + firstName(to) : purpose !== "Referral" && company ? " " + company + " team" : ""},`;
  const name = profile.name || "";
  const text = {
    Referral: [
      title ? `Referral for ${role}${at}` : company ? `Could you refer me at ${company}?` : "Could you refer me?",
      [
        `I’d like to apply for ${role || "a role"}${at}. Would you be open to referring me, or pointing me to the right person?`,
        profile.summary,
        "No problem at all if you can’t.",
      ],
    ],
    "Follow-up": [
      earlier?.subject
        ? "Re: " + earlier.subject.replace(/^(?:re:\s*)+/i, "")
        : "Following up on " + (role || "my message"),
      [
        `I wrote to you about ${role || "work"}${at} and wanted to check whether you’ve had a chance to look.`,
        "I’m still interested, and happy to send anything else that helps.",
      ],
    ],
    "Thank you": [
      "Thank you for your time",
      [
        `Thank you for taking the time to talk with me about ${role || "working"}${at}.`,
        "I’m still interested, and happy to share anything else you need.",
      ],
    ],
  }[purpose];
  return {
    subject: text[0],
    body: [hello, ...text[1], `Thank you,${name ? "\n" + name : ""}`].filter(Boolean).join("\n\n"),
  };
}
// Sent, quiet for five days, and nothing written to that address since.
export function followUps(letters, now = Date.now()) {
  const day = 86_400_000;
  return letters.filter((l) => {
    const age = (now - Date.parse(l.sentAt)) / day;
    return (
      l.status === "Sent" &&
      !l.replied &&
      l.purpose !== "Thank you" &&
      age >= 5 &&
      age <= 30 &&
      !letters.some(
        (o) =>
          o !== l &&
          trim(o.to).toLowerCase() === trim(l.to).toLowerCase() &&
          (o.replied || o.status !== "Sent" || o.sentAt > l.sentAt || o.purpose === "Follow-up"),
      )
    );
  });
}
export function dateKey(value = new Date()) {
  const d = new Date(value);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function dateText(value, options = { month: "short", day: "numeric", year: "numeric" }) {
  if (!value) return "";
  const d = new Date(value.length === 10 ? value + "T12:00:00" : value);
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString("en-GB", options) : "";
}
export function reminders(tracks) {
  return tracks.filter((t) => t.reminder).sort((a, b) => a.reminder.localeCompare(b.reminder));
}
export function taskNotice(data, task) {
  if (!task || ["running", "queued"].includes(task.status)) return null;
  const track = data.tracks.find((t) => t.job.id === task.job && t.stage === "Preparing");
  if (!track) return null;
  const id = "application-" + task.task + "-" + task.status;
  const manual = ["needs", "attempted"].includes(task.status);
  const title =
    task.status === "confirmed"
      ? "Confirmation at "
      : task.status === "stopped"
        ? "Stopped at "
        : task.status === "attempted"
          ? "Check submission at "
          : portalTarget(track.job)
            ? "Your turn at "
            : "Not applied at ";
  return {
    id,
    title: title + track.job.company,
    body: track.job.title + " · " + task.message,
    at: new Date(task.updated).toISOString(),
    job: task.job,
    manual,
    read: !!data.seenApplications?.includes(id),
    to: "apply/" + task.job,
  };
}
export function inbox(data, tasks = []) {
  const due = reminders(data.tracks)
    .filter((t) => t.reminder <= dateKey())
    .map((t) => ({
      id: "reminder-" + t.job.id + "-" + t.reminder,
      title: `Follow up with ${t.job.company}`,
      body: t.job.title,
      to: "job/" + t.job.id,
      read: t.seenReminder === t.reminder,
      at: t.reminder,
    }));
  const updates = tasks.map((t) => taskNotice(data, t)).filter(Boolean);
  return [...due, ...[...updates, ...data.notices].sort((a, b) => b.at.localeCompare(a.at))];
}
export const searchLabel = (q) =>
  [
    q.role || (q.type ? "" : "All roles"),
    q.type,
    q.location,
    q.mode,
    q.confirmedStart && q.start ? "Starts " + monthName(q.start) : monthName(q.start),
    postingWindows[q.postedWithin],
    q.inApp && "In-app forms",
  ]
    .filter(Boolean)
    .join(" · ");
export function portals(q) {
  const keywords = [q.role, q.type === "Internship" ? "internship" : ""].filter(Boolean).join(" ");
  const role = encodeURIComponent(trim(keywords)),
    location = encodeURIComponent(trim(q.location));
  const slug = (v) => encodeURIComponent(trim(v).toLowerCase().replace(/\s+/g, "-"));
  const mode = { Remote: "2", Hybrid: "3", "On-site": "1" }[q.mode];
  return [
    [
      "LinkedIn",
      `https://www.linkedin.com/jobs/search/?keywords=${role}&location=${location}${mode ? "&f_WT=" + mode : ""}`,
    ],
    [
      "Naukri",
      `https://www.naukri.com/${keywords ? slug(keywords) + "-" : ""}jobs${q.location ? "-in-" + slug(q.location) : ""}`,
    ],
    [
      "Internshala",
      !q.role && (!q.location || /^india$/i.test(q.location))
        ? "https://internshala.com/internships/"
        : `https://internshala.com/internships/${q.role ? slug(q.role) + "-" : ""}internship${q.location && !/^india$/i.test(q.location) ? "-in-" + slug(q.location) : ""}/`,
    ],
    ["AICTE", `https://internship.aicte-india.org/internships?q=${role}`],
    ["Wellfound", `https://wellfound.com/jobs?query=${role}`],
    ["National Career Service", "https://www.ncs.gov.in/"],
  ];
}
