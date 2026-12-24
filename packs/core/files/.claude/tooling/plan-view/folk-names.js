// Loxper world: what the townspeople are called. Women's names and men's names, each under the language it comes from;
// nothing that is given to both, or that reads like the other in Serbian (Saša, Vanja, Nikola, Andrea, Consuelo, Keiko).
// The robots' names (Sveta, Rade, Toma, Vida, Spasa) are theirs alone. Pure data and an order to give them out in.

import { createRandom, hashString } from "./world-art.js";

const list = (text) => text.trim().split(/\s+/);

export const WOMEN = {
  serbian: list("Milena Dragana Ljubica Jelena Teodora Katarina Danica Ruža Nada Sonja Vesna Nevena Senka Milica Jovana Marija Snežana Gordana Slavica Biljana Tijana Anđela Bojana Ivana Kristina Natalija Olivera Radmila Desanka Zorica Mirjana Dunja Iskra Kosara Maja"),
  croatian: list("Tihana Dubravka Željka Jadranka Nives Petra Morana"),
  slovene: list("Špela Urška Mojca Neža Tjaša Alenka Metka"),
  macedonian: list("Cvetanka Blagica Violeta"),
  bulgarian: list("Rositsa Kalina Yordanka Tsvetelina Radka Boryana"),
  polish: list("Zofia Agnieszka Jadwiga Halina Danuta Wiktoria Kinga"),
  czech: list("Zuzana Markéta Jitka Eliška Tereza Lenka Věra"),
  russian: list("Olga Irina Galina Polina Zinaida Larisa Anastasia Nadezhda"),
  ukrainian: list("Oksana Solomiya Olena Zoryana Daryna"),
  german: list("Greta Heidi Ingrid Ursula Gisela Hannelore Brigitte Liesel Anneliese Frieda Käthe Monika Sabine Helga Renate Ilse Clara Johanna Gudrun Mathilda Marlene Hildegard Lotte Wiebke Silke Antje Elke Franziska Charlotte Rosemarie Lena Annika"),
  french: list("Colette Odette Amélie Solène Geneviève Margaux Juliette Céline Élodie"),
  italian: list("Chiara Giulia Francesca Fiorella Bianca Ornella Giovanna"),
  spanish: list("Lucía Carmen Dolores Esperanza Ximena Catalina Marisol Inés Mariana"),
  greek: list("Eleni Despina Kalliope Ioanna Athina Penelope"),
  scandinavian: list("Freya Astrid Solveig Sigrid Ingeborg Linnea Ylva Signe Ragnhild"),
  hungarian: list("Ilona Erzsébet Piroska Réka Boglárka"),
  turkish: list("Elif Zeynep Emine Aylin"),
  arabic: list("Leila Salma Aisha Yasmin Samira Khadija Zahra Latifa Mariam"),
  persian: list("Shirin Parisa Nasrin Golnaz Roxana"),
  indian: list("Priya Lakshmi Ananya Sunita Kavita Meera Deepika Nandini"),
  japanese: list("Yumi Sakura Hana Akemi Natsumi"),
  chinese: list("Meiling Xiulan Xiaomei"),
  korean: list("Soyeon Minji Eunji"),
  african: list("Abena Akosua Nomvula Aminata Nneka Zuri"),
  celtic: list("Siobhán Niamh Aoife Maeve Deirdre Bronwen Fiona"),
  english: list("Emma Harriet Phoebe Eleanor"),
  hebrew: list("Miriam Esther Shoshana"),
  dutch: list("Femke Marijke"),
  caucasian: list("Anahit Ketevan"),
  romanian: list("Ileana Doina"),
  faraway: list("Aigul Leilani"),
};

export const MEN = {
  serbian: list("Jovan Stefan Marko Luka Vuk Petar Filip Ognjen Bogdan Relja Zoran Dejan Miloš Pavle Goran Đorđe Dragan Veljko Vladimir Miroslav Nemanja Lazar Uroš Dušan Branko Živko Milorad Nenad Vukašin Mladen Srđan Momčilo Aleksandar Jakov Andrej"),
  croatian: list("Hrvoje Zvonimir Krešimir Josip Domagoj Branimir Tihomir"),
  slovene: list("Anže Matjaž Janez Gašper Primož Blaž Rok"),
  macedonian: list("Blagoj Trajko Ljupčo"),
  bulgarian: list("Georgi Dimitar Kaloyan Plamen Stoyan Hristo"),
  polish: list("Mateusz Wojciech Krzysztof Kazimierz Zbigniew Grzegorz Jacek"),
  czech: list("Václav Ondřej Zdeněk Jiří Bohumil Vojtěch Radek"),
  russian: list("Dmitri Sergei Alexei Mikhail Boris Oleg Igor Fyodor"),
  ukrainian: list("Taras Ostap Yaroslav Danylo Vasyl"),
  german: list("Otto Hans Klaus Jürgen Wolfgang Günther Dieter Fritz Karl Heinrich Friedrich Matthias Uwe Horst Holger Moritz Felix Johannes Anton Emil Konrad Rainer Ulrich Florian Bernd Gerhard Manfred Helmut Torsten Jonas Walter Rüdiger"),
  french: list("Hugo Étienne Baptiste Thierry Gaston Olivier Jacques Guillaume Marcel"),
  italian: list("Paolo Giuseppe Lorenzo Enzo Giacomo Salvatore Umberto"),
  spanish: list("Mateo Diego Javier Pablo Joaquín Rafael Ignacio João Esteban"),
  greek: list("Yannis Kostas Spyros Stavros Thanasis Vangelis"),
  scandinavian: list("Lars Björn Sven Magnus Nils Gunnar Rasmus Mikko Knut"),
  hungarian: list("László István Gábor Zoltán Ferenc Sándor"),
  turkish: list("Emre Mehmet Kerem Orhan Hakan"),
  arabic: list("Omar Samir Hassan Karim Yusuf Tariq Khalid Ibrahim Farid"),
  persian: list("Dariush Behrouz Farhad Kaveh Cyrus"),
  indian: list("Arjun Ravi Rajesh Vikram Sanjay Suresh Ashok Gopal"),
  japanese: list("Kenji Hiroshi Takeshi Daisuke Haruto Ichiro"),
  chinese: list("Jianguo Zhiqiang Guowei Dawei"),
  korean: list("Minho Dongwook Seungho"),
  african: list("Kofi Kwame Sipho Kamau Babajide Mamadou Ousmane"),
  celtic: list("Finn Cormac Declan Fergus Callum Seamus Rhys"),
  english: list("Duncan Arthur Noah Oscar Henry"),
  hebrew: list("Eitan Moshe"),
  dutch: list("Joost Willem Pieter Maarten"),
  caucasian: list("Levan Vahan Tigran"),
  romanian: list("Mihai Radu"),
  faraway: list("Nurlan Batu"),
};

export const SLAVIC = ["serbian", "croatian", "slovene", "macedonian", "bulgarian", "polish", "czech", "russian", "ukrainian"];

// Of every twenty names eight are Slavic (S), three German (G) and nine from everywhere else (O), whoever is asked first.
const MIX = "SOGSOSOOSGOSOSOGOSOS";

const orders = new Map();
/** Every woman's (or man's) name once, in this town's order: [{ name, origin }]. Two people with the same number would share one. */
export function namesInTurn(woman, town) {
  const key = `${woman ? "w" : "m"}:${town}`;
  if (orders.has(key)) return orders.get(key);
  const random = createRandom(hashString(`names:${key}`));
  const bags = { S: [], G: [], O: [] };
  for (const [origin, names] of Object.entries(woman ? WOMEN : MEN)) for (const name of names) bags[origin === "german" ? "G" : SLAVIC.includes(origin) ? "S" : "O"].push({ name, origin });
  for (const bag of Object.values(bags)) for (let i = bag.length - 1; i > 0; i -= 1) {
    const k = Math.floor(random() * (i + 1));
    [bag[i], bag[k]] = [bag[k], bag[i]];
  }
  const out = [];
  for (let i = 0; bags.S.length || bags.G.length || bags.O.length; i += 1) {
    const from = bags[MIX[i % MIX.length]];
    if (from.length) out.push(from.pop());
  }
  if (orders.size > 40) orders.clear();
  orders.set(key, out);
  return out;
}
