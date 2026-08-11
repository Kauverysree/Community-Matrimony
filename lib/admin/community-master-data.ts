// Seed data for the merged Religion → Community → Sub-Community master.
// Mirrors the recommended normalized schema: religions / communities / sub_communities.

export interface SubCommunitySeed {
  id: string;
  name: string;
}

export interface CommunitySeed {
  id: string;
  name: string;
  subCommunities: SubCommunitySeed[];
}

export interface ReligionSeed {
  id: string;
  name: string;
  communities: CommunitySeed[];
}

let counter = 0;
function id(prefix: string) {
  counter += 1;
  return `${prefix}-${counter}`;
}

function community(name: string, subs: string[]): CommunitySeed {
  return { id: id("community"), name, subCommunities: subs.map((s) => ({ id: id("sub"), name: s })) };
}

function religion(name: string, communities: CommunitySeed[]): ReligionSeed {
  return { id: id("religion"), name, communities };
}

export const RELIGION_MASTER: ReligionSeed[] = [
  religion("Hindu", [
    community("Brahmin", ["Iyer", "Iyengar", "Smartha", "Havyaka", "Namboodiri", "Saraswat", "Chitpavan", "Deshastha", "Karhade", "Kanyakubj", "Gaur", "Maithil", "Bhumihar", "Telugu Brahmin", "Vaidiki", "Velanadu", "Vellanadu", "Shivalli", "Kota", "Madhwa"]),
    community("Vanniyar", ["Naicker", "Gounder Vanniyar", "Palli", "Agnikula Kshatriya"]),
    community("Mudaliar", ["Sengunthar", "Thuluva Vellalar", "Agamudai Mudali", "Isai Vellalar"]),
    community("Chettiar", ["Nagarathar", "Devanga Chettiar", "Beri Chetty", "Vaniyar", "Komati"]),
    community("Gounder", ["Kongu Vellalar", "Vettuva Gounder", "Padaiyachi", "Nattu Gounder"]),
    community("Naidu", ["Balija", "Kamma", "Kapu", "Gavara", "Velama"]),
    community("Reddy", ["Panta Reddy", "Motati", "Pakanati", "Pedakanti"]),
    community("Nair", ["Menon", "Kurup", "Pillai", "Panicker"]),
    community("Kshatriya", ["Rajput", "Maratha", "Khandayat", "Bunt"]),
    community("Yadav", ["Ahir", "Golla", "Konar", "Gop"]),
    community("Vishwakarma", ["Kammalar", "Achari", "Goldsmith", "Blacksmith", "Carpenter", "Sculptor"]),
    community("Scheduled Castes", ["Paraiyar", "Arunthathiyar", "Chakkiliyar", "Madiga", "Mala", "Jatav", "Mahar"]),
    community("Scheduled Tribes", ["Irula", "Toda", "Kurumba", "Gond", "Bhil", "Santhal", "Mizo", "Khasi"]),
  ]),
  religion("Muslim", [
    community("Sunni", ["Hanafi", "Shafi", "Maliki", "Hanbali"]),
    community("Shia", ["Ithna Ashari", "Bohra", "Khoja"]),
    community("Community", ["Mappila", "Rowther", "Labbai", "Ansari", "Qureshi", "Pathan", "Syed", "Sheikh", "Mughal"]),
  ]),
  religion("Christian", [
    community("Roman Catholic", ["Latin Catholic", "Syrian Catholic"]),
    community("Orthodox", ["Syrian Orthodox", "Jacobite", "Mar Thoma", "Knanaya"]),
    community("Protestant", ["CSI", "CNI", "Pentecostal"]),
  ]),
  religion("Sikh", [
    community("Jat Sikh", []),
    community("Khatri", []),
    community("Ramgarhia", []),
    community("Arora", []),
    community("Lubana", []),
    community("Mazhabi", []),
  ]),
  religion("Jain", [
    community("Digambar", ["Terapanthi"]),
    community("Shwetambar", ["Oswal", "Agarwal Jain"]),
  ]),
  religion("Buddhist", [
    community("Neo Buddhist", []),
    community("Tibetan", []),
    community("Mahayana", []),
    community("Theravada", []),
  ]),
  religion("Parsi (Zoroastrian)", [
    community("Irani", []),
    community("Parsi", []),
  ]),
  religion("Jewish", []),
  religion("Baháʼí", []),
  religion("Tribal / Indigenous", []),
  religion("Inter Religion", []),
  religion("Other", []),
];

export const LANGUAGE_MASTER: string[] = [
  "Tamil", "Telugu", "Kannada", "Malayalam", "Hindi", "Marathi", "Gujarati", "Punjabi",
  "Bengali", "Odia", "Assamese", "Urdu", "Konkani", "Tulu", "Sindhi", "Kashmiri",
  "Sanskrit", "Bhojpuri", "Rajasthani", "Others",
];
