import { retrieveKnowledgeChunks } from "./knowledge-retrieval.js";

const rows = [
 ["bio-01","Biology","en","mitochondria ATP synthesis cellular respiration","Mitochondria are the main sites of aerobic cellular respiration. The inner mitochondrial membrane hosts the electron transport chain and ATP synthase, which produces ATP by oxidative phosphorylation."],
 ["bio-02","Biology","hi","क्लोरोफिल प्रकाश अभिक्रिया photolysis water","प्रकाश अभिक्रिया में chlorophyll प्रकाश ऊर्जा absorb करता है। पानी का photolysis होकर electrons, protons और oxygen बनते हैं; यह प्रक्रिया thylakoid membrane पर होती है।"],
 ["bio-03","Biology","hinglish","nephron glomerular filtration kidney ultrafiltration","Nephron की glomerulus में blood pressure के कारण ultrafiltration होता है। पानी और छोटे solutes Bowman's capsule में filter होते हैं, जबकि blood cells और बड़े proteins सामान्यतः रक्त में रहते हैं।"],
 ["bio-04","Biology","en","xylem transpiration cohesion tension water transport","Xylem transports water from roots to leaves. Transpiration creates negative pressure, while cohesion between water molecules and adhesion to xylem walls maintain the cohesion-tension column."],
 ["bio-05","Biology","hi","फ्लोएम translocation pressure flow sucrose","Phloem में sucrose का translocation source से sink की ओर pressure-flow mechanism द्वारा होता है। Source पर loading से osmotic pressure बढ़ता है और sink पर unloading होती है।"],
 ["bio-06","Biology","hinglish","meiosis crossing over chiasmata prophase one","Meiosis की prophase I में homologous chromosomes pair होते हैं। Pachytene stage पर crossing over होता है और diplotene में chiasmata दिखाई देते हैं, जिससे genetic recombination होता है।"],
 ["bio-07","Biology","en","Mendel monohybrid cross phenotypic ratio three one","A Mendelian monohybrid cross between two heterozygotes produces a 3:1 phenotypic ratio in the F2 generation when complete dominance applies. The genotypic ratio is 1:2:1."],
 ["bio-08","Biology","hi","हार्डी वाइनबर्ग p square two pq q square equilibrium","Hardy-Weinberg equilibrium (हार्डी-वाइनबर्ग सिद्धांत) में allele frequencies p और q का योग 1 होता है। Genotype frequencies p square, two p q (2pq) और q square होती हैं; pq term और equilibrium evolutionary forces न हों तो स्थिर रहते हैं।"],
 ["bio-09","Biology","hinglish","hemoglobin oxygen dissociation curve Bohr effect","Hemoglobin की oxygen dissociation curve sigmoid होती है। CO2 और H+ बढ़ने पर Bohr effect के कारण oxygen affinity घटती है और tissues में oxygen release आसान होता है।"],
 ["bio-10","Biology","en","alveoli gas exchange diffusion partial pressure","Alveoli provide a large, thin, moist surface for gas exchange. Oxygen diffuses into pulmonary capillary blood and carbon dioxide diffuses into alveolar air down their partial-pressure gradients."],
 ["bio-11","Biology","hi","सिनेप्स acetylcholine neurotransmitter synaptic cleft","Chemical synapse में presynaptic neuron neurotransmitter जैसे acetylcholine release करता है। यह synaptic cleft पार करके postsynaptic receptors से bind करता है और signal आगे बढ़ाता है।"],
 ["bio-12","Biology","hinglish","insulin glucagon blood glucose glycogenesis liver","Insulin blood glucose को कम करता है और liver तथा muscles में glycogenesis बढ़ाता है। Glucagon इसके विपरीत glycogen breakdown और gluconeogenesis को बढ़ाकर glucose level बढ़ाता है।"],
 ["bio-13","Biology","en","Calvin cycle RuBisCO carbon fixation rubisco","The Calvin cycle fixes carbon dioxide in the chloroplast stroma. RuBisCO catalyses carboxylation of RuBP, producing two molecules of 3-phosphoglycerate in the C3 pathway."],
 ["bio-14","Biology","hi","राइजोबियम nitrogen fixation nitrogenase root nodules","Rhizobium legume plants की root nodules में रहता है। Nitrogenase enzyme atmospheric nitrogen को ammonia में reduce करता है; leghemoglobin nodule में oxygen concentration नियंत्रित करता है।"],
 ["bio-15","Biology","hinglish","DNA replication helicase replication fork polymerase","DNA replication में helicase double helix खोलता है और replication fork बनता है। DNA polymerase template strand पर complementary nucleotides जोड़ता है, जबकि primase RNA primer बनाता है।"],
 ["bio-16","Biology","en","RNA splicing introns exons spliceosome","During eukaryotic RNA processing, the spliceosome removes introns and joins exons. Alternative splicing can produce different mature messenger RNA molecules from one primary transcript."],
 ["bio-17","Biology","hi","AUG start codon methionine translation","Translation में AUG start codon होता है और सामान्यतः methionine amino acid को code करता है। Ribosome इसी codon से polypeptide synthesis शुरू करता है।"],
 ["bio-18","Biology","hinglish","lac operon repressor inducer lactose gene regulation","Lac operon में lactose से बना allolactose inducer repressor से bind करता है। Repressor operator से हटता है और structural genes की transcription शुरू हो सकती है।"],
 ["bio-19","Biology","en","PCR denaturation annealing extension DNA amplification","Polymerase chain reaction amplifies a target DNA segment through repeated cycles of denaturation, primer annealing and extension by a thermostable DNA polymerase such as Taq."],
 ["bio-20","Biology","hi","ELISA antigen antibody enzyme linked immunosorbent assay","ELISA में antigen-antibody interaction की मदद से किसी sample में specific antigen या antibody detect किया जाता है। Enzyme-linked reaction colour change देता है।"],
 ["phy-21","Physics","hinglish","Boyle law pressure volume inverse temperature constant","Boyle's law के अनुसार constant temperature पर gas का pressure और volume inversely proportional होते हैं। इसलिए P1V1 equals P2V2 for a fixed amount of gas."],
 ["phy-22","Physics","en","Ohm law voltage current resistance V equals IR","Ohm's law states that voltage across an ohmic conductor equals current multiplied by resistance, V = IR, provided physical conditions such as temperature remain constant."],
 ["phy-23","Physics","hi","किर्चॉफ junction rule current conservation circuit","Kirchhoff के junction rule के अनुसार किसी junction पर आने वाली currents का योग जाने वाली currents के योग के बराबर होता है। यह charge conservation पर आधारित है।"],
 ["phy-24","Physics","hinglish","capacitor dielectric capacitance permittivity plate","Parallel plate capacitor की capacitance dielectric डालने पर बढ़ती है। Capacitance permittivity और plate area के proportional तथा plate separation के inversely proportional होती है।"],
 ["phy-25","Physics","en","Faraday law electromagnetic induction magnetic flux emf","Faraday's law states that induced electromotive force equals the negative rate of change of magnetic flux through a circuit. A changing magnetic flux produces induced emf."],
 ["phy-26","Physics","hi","लेन्ज का नियम induced current magnetic flux परिवर्तन","Lenz's law के अनुसार induced current की दिशा ऐसी होती है कि उसका magnetic field उस flux change का विरोध करता है जिसने current उत्पन्न किया।"],
 ["phy-27","Physics","hinglish","photoelectric effect threshold frequency work function photons","Photoelectric emission तभी होती है जब incident light की frequency threshold frequency से अधिक हो। Work function metal से electron निकालने के लिए आवश्यक minimum energy है।"],
 ["phy-28","Physics","en","de Broglie wavelength Planck constant momentum","The de Broglie relation assigns a wavelength to a moving particle: lambda equals Planck's constant divided by momentum, λ = h/p."],
 ["phy-29","Physics","hi","बोर त्रिज्या hydrogen atom quantized orbit","Bohr model में hydrogen atom के electron की allowed orbits quantized होती हैं। Ground-state Bohr radius लगभग 0.529 angstrom है।"],
 ["phy-30","Physics","hinglish","nuclear binding energy mass defect nucleus","Nucleus की binding energy mass defect से मिलती है। Mass defect और energy का संबंध Einstein equation E = mc² से दिया जाता है।"],
 ["phy-31","Physics","en","Snell law refraction refractive index sine angles","Snell's law relates the angles of incidence and refraction to refractive indices: n1 sin theta1 equals n2 sin theta2."],
 ["phy-32","Physics","hi","यंग द्वि-छिद्र प्रयोग interference fringe width","Young's double slit experiment में coherent light waves interfere करती हैं। Fringe width wavelength और screen distance के proportional तथा slit separation के inversely proportional होती है।"],
 ["phy-33","Physics","hinglish","Doppler effect frequency source observer motion","Doppler effect में source और observer की relative motion के कारण observed frequency बदलती है। पास आते समय frequency बढ़ती है और दूर जाते समय घटती है।"],
 ["phy-34","Physics","en","simple harmonic motion restoring force acceleration displacement","In simple harmonic motion, the restoring force and acceleration are proportional to displacement and directed toward the equilibrium position: a = -omega squared x."],
 ["phy-35","Physics","hi","न्यूटन दूसरा नियम बल द्रव्यमान त्वरण F ma","Newton के second law के अनुसार net force momentum के rate of change के बराबर है। Constant mass के लिए F = ma होता है।"],
 ["phy-36","Physics","hinglish","work energy theorem net work kinetic energy","Work-energy theorem के अनुसार किसी object पर किया गया net work उसकी kinetic energy में change के बराबर होता है।"],
 ["phy-37","Physics","en","gravitational potential escape velocity earth mass radius","Escape velocity is the minimum speed required for an object to escape a celestial body's gravitational field without further propulsion. For a spherical body it is square root of 2GM/R."],
 ["phy-38","Physics","hi","कूलॉम नियम विद्युत बल आवेश दूरी वर्ग","Coulomb's law (कूलॉम नियम) के अनुसार दो point charges (आवेश) के बीच electrostatic force (विद्युत बल) दूरी (दूरी) के square (वर्ग) के inversely proportional होता है।"],
 ["phy-39","Physics","hinglish","Gauss law electric flux enclosed charge","Gauss's law के अनुसार closed surface से total electric flux enclosed charge divided by permittivity of free space के बराबर होता है।"],
 ["phy-40","Physics","en","thermodynamics entropy second law spontaneous process","The second law of thermodynamics states that the total entropy of an isolated system never decreases. Spontaneous processes increase total entropy."],
 ["chem-41","Chemistry","hi","ले शातेलिये सिद्धांत equilibrium pressure temperature","Le Chatelier's principle के अनुसार equilibrium system पर pressure, temperature या concentration का बदलाव करने से equilibrium उस बदलाव के प्रभाव को कम करने वाली दिशा में shift होता है।"],
 ["chem-42","Chemistry","hinglish","Henderson Hasselbalch equation buffer pH pKa","Henderson-Hasselbalch equation buffer pH को pKa plus log of conjugate base concentration divided by weak acid concentration के रूप में व्यक्त करती है।"],
 ["chem-43","Chemistry","en","Nernst equation cell potential ion concentration","The Nernst equation relates electrode or cell potential to standard potential and reaction quotient. It accounts for ion concentrations under non-standard conditions."],
 ["chem-44","Chemistry","hi","sp3 संकरण methane tetrahedral geometry","Methane में carbon का sp3 hybridization होता है। चार equivalent hybrid orbitals tetrahedral geometry बनाते हैं और bond angle लगभग 109.5 degrees होता है।"],
 ["chem-45","Chemistry","hinglish","aldol condensation beta hydroxy carbonyl dehydration","Aldol condensation में alpha hydrogen वाला aldehyde या ketone enolate बनाता है। Addition के बाद beta-hydroxy carbonyl compound बनता है, जो dehydration कर सकता है।"],
 ["chem-46","Chemistry","en","Cannizzaro reaction aldehyde no alpha hydrogen disproportionation","The Cannizzaro reaction is a disproportionation of aldehydes that lack alpha hydrogen. One aldehyde molecule is oxidized to carboxylate while another is reduced to alcohol."],
 ["chem-47","Chemistry","hi","मार्कोवनिकोव नियम alkene addition carbocation","Markovnikov rule के अनुसार unsymmetrical alkene पर HX addition में hydrogen उस carbon पर जुड़ता है जिस पर पहले से अधिक hydrogen हों; अधिक stable carbocation बनता है।"],
 ["chem-48","Chemistry","hinglish","SN1 reaction carbocation racemization nucleophilic substitution","SN1 nucleophilic substitution दो चरणों में होती है। पहले leaving group निकलकर carbocation बनाता है; फिर nucleophile attack करता है और chiral centre पर racemization संभव है।"],
 ["chem-49","Chemistry","en","electrochemical cell salt bridge ion migration charge balance","A salt bridge completes the circuit in an electrochemical cell and maintains electrical neutrality by allowing ion migration between half-cells."],
 ["chem-50","Chemistry","hi","मोलरता dilution सूत्र M1V1 M2V2","Dilution में solute की moles स्थिर रहती हैं। इसलिए initial molarity times initial volume equals final molarity times final volume, M1V1 = M2V2."]
];

export const KNOWLEDGE_RETRIEVAL_EVAL_SET = Object.freeze(rows.map(([id,subject,language,query,text]) => Object.freeze({
 id,subject,language,query,expectedChunkIds:Object.freeze([id]),expectedTerms:Object.freeze(query.toLocaleLowerCase().split(/\s+/).filter(term=>term.length>2))
})));

export const KNOWLEDGE_RETRIEVAL_EVAL_CHUNKS = Object.freeze(rows.map(([id,subject,language,query,text],index) => Object.freeze({
 id,sourceId:"eval-"+subject.toLowerCase(),chunkIndex:index,text,pageNumber:index+1
})));

export function evaluateKnowledgeRetrieval({
 dataset=KNOWLEDGE_RETRIEVAL_EVAL_SET,
 chunks=KNOWLEDGE_RETRIEVAL_EVAL_CHUNKS,
 retrieve=retrieveKnowledgeChunks,
 limit=5,
 retrievalOptions={}
}={}) {
 if(!Array.isArray(dataset)||!Array.isArray(chunks))throw new TypeError("Evaluation dataset and chunks must be arrays.");
 if(typeof retrieve!=="function")throw new TypeError("A retrieval function is required.");
 if(!dataset.length)throw new TypeError("Evaluation dataset cannot be empty.");
 const k=Math.max(1,Math.min(50,Math.floor(Number(limit)||5))),rows=[],languageStats=new Map();
 let hits1=0,hits3=0,hitsK=0,reciprocalRank=0,recallK=0;
 for(const example of dataset){
  if(!example?.id||!String(example.query||"").trim()||!Array.isArray(example.expectedChunkIds)||!example.expectedChunkIds.length)throw new TypeError("Each evaluation example needs an ID, query and relevant chunk IDs.");
  const result=retrieve(example.query,chunks,{...retrievalOptions,limit:k}),ranked=Array.isArray(result?.results)?result.results:[],relevant=new Set(example.expectedChunkIds);
  const rank=ranked.findIndex(item=>relevant.has(item.chunkId))+1,found=rank>0,foundRelevant=ranked.filter(item=>relevant.has(item.chunkId)).length;
  if(rank===1)hits1++;if(rank>0&&rank<=3)hits3++;if(found)hitsK++;reciprocalRank+=found?1/rank:0;recallK+=foundRelevant/relevant.size;
  const language=example.language||"unknown",stats=languageStats.get(language)||{queries:0,hitsAtK:0,reciprocalRank:0};stats.queries++;if(found)stats.hitsAtK++;stats.reciprocalRank+=found?1/rank:0;languageStats.set(language,stats);
  rows.push({id:example.id,language,subject:example.subject||"unknown",rank:found?rank:null,hitAt1:rank===1,hitAt3:found&&rank<=3,hitAtK:found,topChunkId:ranked[0]?.chunkId??null,method:result?.method||"unknown"});
 }
 const total=dataset.length,ratio=value=>Number((value/total).toFixed(4));
 return{
  datasetVersion:1,queryCount:total,limit:k,
  metrics:{hitAt1:ratio(hits1),hitAt3:ratio(hits3),hitAtK:ratio(hitsK),meanReciprocalRank:ratio(reciprocalRank),recallAtK:ratio(recallK)},
  byLanguage:Object.fromEntries([...languageStats].map(([language,stats])=>[language,{queryCount:stats.queries,hitAtK:Number((stats.hitsAtK/stats.queries).toFixed(4)),meanReciprocalRank:Number((stats.reciprocalRank/stats.queries).toFixed(4))}])),
  unresolvedQueryIds:rows.filter(row=>!row.hitAtK).map(row=>row.id),
  results:rows
 };
}
