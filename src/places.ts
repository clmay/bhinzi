// Where coffee grows: every producing country we could find, the names its regions and districts go by on a bag,
// and the scene that suits it: the farm, where none of the others really would. Spelling variants sit side by side; accents, case, and apostrophes don't matter.
// Names that have been superseded stay, since the trade goes on using them, and say what they're called or where they are now.
// Checked in December 2026 against ISO 3166-2, GeoNames, and reports of each country's reforms: ISO 3166-2 is years behind on some.
// A name that several countries share is listed under each: src/origin.ts sorts out which one is meant.
import type { SceneId } from './origin';

export interface Country {
  name: string;
  scene: SceneId;
  /** Other names for the country itself. */
  aka?: string;
  /** Regions, districts, islands, and towns. */
  regions?: string;
  /** Parts of the country that look like somewhere else. */
  except?: Partial<Record<SceneId, string>>;
  /** Provinces redrawn since the names on bags were settled: "Butanyerera: Kayanza, Ngozi" says where both are now. */
  within?: string;
  /** Names that have been replaced, and by what: "Orissa: Odisha". Bags may go on using either. */
  renamed?: string;
}

export const PLACES: Country[] = [
  // East Africa and the Horn
  {
    name: 'Ethiopia', scene: 'highlands', aka: 'Ethiopian',
    regions: `Oromia, Oromiya, Guji, East Guji, West Guji, Sidamo, Sidama, Yirgacheffe, Yirgachefe, Yirga Cheffe, Yirga Chefe, Irgachefe, Gedeo, Gedeb, Kochere, Kochore, Wenago, Dilla, Aricha, Adado, Konga, Idido, Chelbesa, Chelelektu, Worka, Halo Beriti, Banko Gotiti,
      Harrar, Harar, Harer, Hararghe, Harerge, Limu, Limmu, Jimma, Djimma, Djimmah, Jima, Agaro, Gera, Gomma, Kaffa, Kefa, Keffa, Bonga, Bench Maji, Bench Sheko, Gesha Village, Gori Gesha, Mizan Teferi, Teppi, Tepi, Sheka, Bebeka, Yeki,
      Shakiso, Shakisso, Uraga, Hambela, Hambella, Kercha, Bule Hora, Odo Shakiso, Adola, Dimtu, Buku, Bensa, Bona Zuria, Arbegona, Chire, Aroresa, Aleta Wondo, Dale, Daye Bensa, Shantawene, Bombe, Nensebo, Nansebo, Yirgalem, Yirga Alem, Hawassa, Awassa,
      Bale, Bale Mountains, Harenna, Delo Mena, Arsi, West Arsi, Lekempti, Nekemte, Nekempte, Wellega, Wollega, Welega, Wallaga, Gimbi, Ghimbi, Kelem Wollega, Illubabor, Ilubabor, Illu Aba Bora, Buno Bedele, Bedele, Metu, Yayu, Anfilloo, Amaro, Kelloo, West Omo, Gamo Gofa, Wolayita, Wolaita, Amhara, Gojjam, Zege, Bahir Dar, SNNPR, South Ethiopia, Central Ethiopia, South West Ethiopia, Gamo, Gofa, South Omo, Konso, Burji, Basketo, Dawro, Konta, Gurage, Hadiya, Kembata, Halaba, Silte, Yem, Benishangul-Gumuz, Gambela, Majang`,
    within: 'South Ethiopia: Gedeo, Yirgacheffe, Gedeb, Kochere, Wenago, Dilla, Aricha, Adado, Konga, Idido, Chelbesa, Chelelektu, Worka, Halo Beriti, Banko Gotiti, Amaro, Gamo Gofa, Gamo, Gofa, Wolayita, South Omo, Konso, Burji, Basketo; South West Ethiopia: Kaffa, Bonga, Bench Maji, Bench Sheko, Gesha Village, Mizan Teferi, Tepi, Sheka, Yeki, Bebeka, West Omo, Dawro, Konta; Central Ethiopia: Gurage, Hadiya, Kembata, Halaba, Silte, Yem; Sidama: Bensa, Bona Zuria, Arbegona, Chire, Aroresa, Aleta Wondo, Dale, Daye Bensa, Shantawene, Bombe, Yirgalem, Hawassa',
    renamed: 'SNNPR: South Ethiopia, Central Ethiopia, South West Ethiopia, Sidama',
  },
  { name: 'Eritrea', scene: 'highlands', regions: 'Filfil, Solomuna' },
  {
    name: 'Kenya', scene: 'savanna', aka: 'Kenyan',
    regions: `Nyeri, Kirinyaga, Kiambu, Murang'a, Muranga, Embu, Meru, Tharaka Nithi, Machakos, Makueni, Thika, Ruiru, Othaya, Tetu, Mathira, Karatina, Mukurweini, Gatundu, Kerugoya, Mount Kenya, Mt Kenya, Aberdare, Nakuru, Solai, Bungoma, Mount Elgon Kenya, Trans Nzoia, Kitale, Kisii, Nyamira, Kericho, Nandi, Nandi Hills, Baringo, Taita Taveta, Homa Bay, Migori, Kitui, Uasin Gishu, Elgeyo Marakwet, West Pokot, Bomet, Laikipia, Nyanza, Kisumu, Siaya, Busia, Narok`,
    except: { congo: 'Kakamega, Vihiga' },
  },
  {
    name: 'Tanzania', scene: 'savanna', aka: 'Tanzanian, Tanganyika',
    regions: `Kilimanjaro, Moshi, Arusha, Arumeru, Mount Meru, Karatu, Ngorongoro, Oldeani, Mbulu, Manyara, Mbeya, Mbozi, Ileje, Rungwe, Songwe, Ruvuma, Mbinga, Matengo, Songea, Njombe, Ludewa, Iringa, Kagera, Bukoba, Karagwe, Muleba, Ngara, Mara, Tarime, Morogoro, Uluguru, Tanga, Usambara, Lushoto, Rukwa, Sumbawanga, Katavi, Mwanza, Pare Mountains, Geita`,
    except: { congo: 'Kigoma, Kasulu, Kibondo, Kalinzi, Gombe, Mahale' },
    within: 'Songwe: Mbozi, Ileje; Njombe: Ludewa',
  },
  {
    name: 'Uganda', scene: 'savanna', aka: 'Ugandan',
    regions: `Mount Elgon, Mt Elgon, Bugisu, Bugishu, Mbale, Sironko, Bududa, Bulambuli, Manafwa, Namisindwa, Kapchorwa, Sebei, Sipi, Sipi Falls, Kween, Bukwo, Bukwa, West Nile, Zombo, Paidha, Nebbi, Okoro, Arua, Masaka, Mukono, Luwero, Luweero, Buganda, Busoga, Jinja, Kayunga, Mubende, Mityana, Ankole, Bushenyi, Mbarara, Ntungamo, Ibanda, Rukungiri, Kiruhura, Lwengo, Rakai, Kamuli, Iganga, Gulu, Lira, Acholi, Karamoja, Mitooma, Sheema, Buhweju, Rubirizi, Kalungu, Bukomansimbi, Sembabule, Butambala, Gomba, Mpigi, Buikwe, Kiboga, Kyankwanzi`,
    except: { congo: 'Kyenjojo, Kamwenge, Rwenzori, Ruwenzori, Rwenzoris, Kasese, Kyarumba, Kilembe, Bundibugyo, Bwamba, Fort Portal, Kabarole, Bunyangabu, Toro, Kibale, Hoima, Budongo, Masindi, Bwindi, Kanungu, Kisoro, Kabale, Kigezi, Mgahinga' },
  },
  {
    name: 'Rwanda', scene: 'savanna', aka: 'Rwandan',
    regions: `Huye, Butare, Maraba, Gisagara, Nyanza, Ruhango, Muhanga, Gitarama, Kamonyi, Gakenke, Rulindo, Gicumbi, Byumba, Burera, Kayonza, Kirehe, Ngoma, Rwamagana, Gatsibo, Nyagatare, Bugesera, Kigali, Gasabo, Akagera, Muhazi, Kibungo, Southern Province, Eastern Province, Northern Province`,
    except: { congo: 'Western Province, Nyamasheke, Rusizi, Cyangugu, Nyungwe, Nyamagabe, Gikongoro, Nyaruguru, Karongi, Kibuye, Rutsiro, Ngororero, Gishwati, Nyabihu, Rubavu, Gisenyi, Musanze, Ruhengeri, Virunga Volcanoes, Volcanoes National Park, Lake Kivu Rwanda' },
    renamed: 'Butare: Huye; Gitarama: Muhanga; Byumba: Gicumbi; Cyangugu: Rusizi; Gikongoro: Nyamagabe; Kibuye: Karongi; Gisenyi: Rubavu; Ruhengeri: Musanze; Kibungo: Ngoma',
  },
  {
    name: 'Burundi', scene: 'savanna', aka: 'Burundian',
    regions: `Ngozi, Kirundo, Muyinga, Gitega, Karuzi, Karusi, Mwaro, Buyenzi, Kirimiro, Bweru, Bugesera, Mumirwa, Cankuzo, Ruyigi, Rutana, Bururi, Makamba, Rumonge, Bujumbura, Mutambu, Gahombo, Matongo, Murwi, Busoni, Butanyerera, Buhumuza, Burunga, Tangara, Kiremba`,
    except: { congo: 'Kayanza, Muramvya, Cibitoke, Bubanza, Kibira, Muruta, Kabarore, Bukeye, Musigati' },
    within: 'Butanyerera: Ngozi, Kayanza, Kirundo, Tangara, Kiremba, Busoni, Matongo, Gahombo, Muruta, Kabarore; Buhumuza: Muyinga, Cankuzo, Ruyigi; Burunga: Bururi, Makamba, Rutana, Rumonge; Gitega: Karuzi, Mwaro; Bujumbura: Bubanza, Cibitoke, Musigati, Murwi, Mutambu',
  },
  { name: 'South Sudan', scene: 'savanna', regions: 'Boma Plateau, Yei, Equatoria, Imatong, Yambio, Western Equatoria, Central Equatoria, Eastern Equatoria' },
  { name: 'Sudan', scene: 'savanna', regions: 'Jebel Marra, Darfur' },
  { name: 'Somalia', scene: 'savanna', aka: 'Somaliland' },

  // Southern Africa
  { name: 'Malawi', scene: 'savanna', aka: 'Malawian', regions: 'Mzuzu, Misuku, Misuku Hills, Chitipa, Karonga, Phoka, Phoka Hills, Viphya, Rumphi, Nkhata Bay, Nkhatabay, Mzimba, Ntchisi, Thyolo, Mulanje, Chiradzulu, Zomba, Shire Highlands, Blantyre, Dedza' },
  { name: 'Zambia', scene: 'savanna', aka: 'Zambian', regions: 'Kasama, Mbala, Isoka, Nakonde, Mafinga, Muchinga, Mpika, Lusaka, Kafue, Mazabuka, Mubuyu, Copperbelt, Mkushi, Kateshi, Ngoli, Luapula, Munali, Northern Province, Eastern Province' },
  { name: 'Zimbabwe', scene: 'savanna', aka: 'Zimbabwean, Rhodesia', regions: 'Honde Valley, Chipinge, Chimanimani, Mutasa, Mutare, Vumba, Manicaland, Nyanga, Rusitu, Burma Valley, Mashonaland, Masvingo' },
  { name: 'Mozambique', scene: 'savanna', aka: 'Mozambican, Moçambique', regions: 'Gorongosa, Manica, Niassa, Lichinga, Ibo Island, Quirimbas, Zambezia, Gurue, Gurué, Inhambane, Sofala, Tete, Nampula, Cabo Delgado' },
  { name: 'South Africa', scene: 'savanna', aka: 'South African', regions: 'KwaZulu-Natal, Limpopo, Mpumalanga, Hazyview, Sabie, Barberton' },
  { name: 'Eswatini', scene: 'savanna', aka: 'Swaziland', regions: 'Hhohho, Manzini, Lubombo, Shiselweni' },
  { name: 'Angola', scene: 'savanna', aka: 'Angolan', regions: 'Cuanza Sul, Kwanza Sul, Amboim, Gabela, Huambo, Benguela, Ganda, Bié, Huíla Angola, Libolo, Calulo', except: { congo: 'Uíge, Cabinda, Cazengo, Cuanza Norte, Kwanza Norte, Ndalatando, Golungo Alto, Dembos, Ambriz, Encoge, Zaire Province' } },

  // Central and West Africa
  {
    name: 'DR Congo', scene: 'congo', aka: `DRC, D.R. Congo, Congo DR, Congo DRC, RDC, Dem. Rep. Congo, Democratic Republic of Congo, Democratic Republic of the Congo, République démocratique du Congo, Congo Kinshasa, Zaire, Zaïre, Congo, Congolese`,
    regions: `Kivu, North Kivu, South Kivu, Nord-Kivu, Sud-Kivu, Lake Kivu, Kalehe, Idjwi, Minova, Kabare, Bukavu, Goma, Virunga, Beni, Butembo, Lubero, Rutshuru, Masisi, Walikale, Kirumba, Uvira, Fizi, Ituri, Bunia, Mahagi, Djugu, Mambasa, Tshopo, Kisangani, Isangi, Yangambi, Équateur Province, Mbandaka, Mongala, Lisala, Ubangi, Gemena, Haut-Uele, Bas-Uele, Isiro, Bas-Congo, Kongo Central, Kasai, Kasaï, Maniema, Bandundu, Katanga, Orientale Province, Haut-Katanga, Haut-Lomami, Lualaba, Lomami, Sankuru, Tshuapa, Kwilu, Kwango, Mai-Ndombe, Nord-Ubangi, Sud-Ubangi, Kasaï-Central, Kasaï-Oriental`,
    renamed: 'Bas-Congo: Kongo Central; Orientale Province: Tshopo, Ituri, Haut-Uele, Bas-Uele; Bandundu: Kwilu, Kwango, Mai-Ndombe; Ubangi: Nord-Ubangi, Sud-Ubangi',
  },
  { name: 'Republic of the Congo', scene: 'congo', aka: 'Congo Brazzaville, Congo Republic, Republic of Congo, République du Congo', regions: 'Sangha, Ouesso, Likouala, Mayombe, Cuvette, Niari, Lékoumou, Bouenza, Kouilou' },
  { name: 'Cameroon', scene: 'congo', aka: 'Cameroun, Cameroonian', regions: 'Boyo, Bamenda, Oku, Mount Oku, Kumbo, Bui, Santa Cameroon, Ndop, Bafoussam, Bamileke, Dschang, Foumban, Foumbot, Noun, Bamboutos, Moungo, Nkongsamba, Melong, Mbouda, Buea, Mount Cameroon, Abong-Mbang, Adamawa, Adamaoua, North-West Region, South-West Region, West Region, Littoral Region, East Region' },
  { name: 'Central African Republic', scene: 'congo', aka: 'République centrafricaine, Centrafrique', regions: 'Lobaye, Ouaka, Basse-Kotto, Mambéré-Kadéï, Berbérati, Mbaïki, Bangassou, Mambéré, Sangha-Mbaéré, Mbomou, Haute-Kotto' },
  { name: 'Gabon', scene: 'congo', aka: 'Gabonese', regions: 'Woleu-Ntem, Oyem, Ogooué-Ivindo, Haut-Ogooué, Makokou, Ngounié, Ogooué-Lolo, Moyen-Ogooué, Estuaire' },
  { name: 'Equatorial Guinea', scene: 'congo', aka: 'Guinea Ecuatorial', regions: 'Bioko, Fernando Po, Río Muni, Centro Sur, Kié-Ntem, Wele-Nzas, Annobón', renamed: 'Fernando Po: Bioko' },
  { name: 'São Tomé and Príncipe', scene: 'congo', aka: 'São Tomé, São Tomé e Príncipe, São Tomé & Príncipe, Príncipe', regions: 'Monte Café, Nova Moca' },
  { name: 'Ivory Coast', scene: 'congo', aka: "Côte d'Ivoire, Cote d Ivoire, Ivorian", regions: 'Daloa, Gagnoa, Abengourou, Aboisso, Soubré, San Pédro, Danané, Biankouma, Tonkpi, Dix-Huit Montagnes, Divo, Sassandra, Agnibilékrou, Montagnes, Cavally, Guémon, Haut-Sassandra, Marahoué, Bas-Sassandra, Nawa, Gôh-Djiboua, Comoé, Indénié-Djuablin', renamed: 'Dix-Huit Montagnes: Montagnes' },
  { name: 'Guinea', scene: 'congo', aka: 'Guinée, Guinea Conakry, Guinean', regions: "Macenta, N'Zérékoré, Nzerekore, Ziama, Ziama Macenta, Beyla, Lola, Yomou, Guéckédou, Kissidougou, Guinée Forestière, Fouta Djallon, Labé, Nimba, Faranah, Kankan, Mamou, Kindia" },
  { name: 'Guinea-Bissau', scene: 'congo' },
  { name: 'Sierra Leone', scene: 'congo', regions: 'Kenema, Kailahun, Kono, Gola, Bo District, Kambui, Pujehun, Moyamba' },
  { name: 'Liberia', scene: 'congo', aka: 'Liberian', regions: 'Lofa, Nimba, Bong County, Voinjama, Foya, Bomi, Grand Gedeh, Gbarpolu, Grand Cape Mount, Grand Bassa, Margibi, River Gee' },
  { name: 'Ghana', scene: 'congo', aka: 'Ghanaian', regions: 'Volta Region, Leklebi, Kpedze, Ashanti, Brong Ahafo, Hohoe, Kwahu, Bono, Bono East, Ahafo, Oti', renamed: 'Brong Ahafo: Bono, Bono East, Ahafo' },
  { name: 'Togo', scene: 'congo', aka: 'Togolese', regions: 'Kloto, Kpalimé, Plateaux Region, Danyi, Litimé, Badou, Atakpamé, Akébou, Wawa' },
  { name: 'Benin', scene: 'congo', aka: 'Bénin, Dahomey', regions: 'Allada, Niaouli' },
  { name: 'Nigeria', scene: 'congo', aka: 'Nigerian', regions: 'Mambilla, Mambila, Taraba, Kogi, Kabba, Ekiti, Ondo, Cross River, Jos Plateau, Plateau State, Bauchi, Akwa Ibom, Abia, Obudu, Gembu, Adamawa State, Edo State, Osun, Oyo, Kwara, Benue, Nasarawa, Enugu, Kaduna' },
  { name: 'Cape Verde', scene: 'farm', aka: 'Cabo Verde', regions: 'Fogo, Mosteiros, Santo Antão, Santiago Cape Verde' },
  { name: 'Senegal', scene: 'savanna' },

  // Atlantic and Indian Ocean islands
  { name: 'Saint Helena', scene: 'farm', aka: 'St Helena, St. Helena', regions: 'Bamboo Hedge' },
  { name: 'Spain', scene: 'farm', regions: 'Canary Islands, Islas Canarias, Gran Canaria, Agaete' },
  { name: 'Portugal', scene: 'farm', regions: 'Azores, Açores, São Jorge, Fajã dos Vimes' },
  { name: 'Madagascar', scene: 'madagascar', aka: 'Malagasy', regions: 'Itasy, Vakinankaratra, Antsirabe, Ambositra, Amoron i Mania, Alaotra-Mangoro, Alaotra, Fianarantsoa, Haute Matsiatra, Vatovavy, Fitovinany, Manakara, Mananjary, Farafangana, Sava Region, Sambava, Antalaha, Ambanja, Sambirano, Nosy Be, Ankaizina, Bealanana, Toamasina, Tamatave, Antananarivo, Diana Region, Sofia Region, Analanjirofo, Ambatosoa, Atsinanana, Atsimo-Atsinanana, Analamanga, Bongolava' },
  { name: 'Réunion', scene: 'farm', aka: 'La Réunion, Île de la Réunion, Ile Bourbon', regions: 'Bourbon Pointu, Cilaos, Grand Coude' },
  { name: 'Mauritius', scene: 'farm', aka: 'Île Maurice', regions: 'Chamarel' },
  { name: 'Comoros', scene: 'madagascar', aka: 'Comores', regions: 'Anjouan, Grande Comore, Mohéli' },
  { name: 'Mayotte', scene: 'madagascar' },
  { name: 'Seychelles', scene: 'farm', regions: 'Mahé' },

  // Arabia
  {
    name: 'Yemen', scene: 'arabia', aka: 'Yemeni, Yemenia',
    regions: `Mocha, Mokha, Al Mokha, Al Makha, Haraaz, Haraz, Harazi, Manakhah, Manakha, Bani Matar, Bani Mattar, Mattari, Matari, Bani Ismail, Ismaili, Al Haymah, Al Hayma, Haymah, Hayma, Sana'a, Sanaa, Sanani, Sanani Mocha, Raymah, Raimah, Raymi, Rayma, Ibb, Ibbi, Al Udayn, Udaini, Taiz, Ta'izz, Dhamar, Dhamari, Anis, Anisi, Utmah, Wusab, Wesab, Hajjah, Hajji Yemen, Mahwit, Al Mahwit, Mahweet, Buraa, Bura'a, Bura, Sa'dah, Saada, Sadah, Khawlan, Khulani, Khawlani, Yafa, Yafi, Yafei, Al Bayda, Jabal Bura, Jabal Sabir, Jabal Raymah, Amran, Al Hudaydah, Hodeidah, Lahij, Al Dhale, Abyan`,
  },
  { name: 'Saudi Arabia', scene: 'arabia', aka: 'Saudi, KSA', regions: 'Jazan, Jizan, Jazan Mountains, Khawlani Saudi, Asir, Aseer, Al Baha, Al Bahah, Fayfa, Fifa Mountains, Ad Dayer, Ad Dair, Al Dayer' },
  { name: 'Oman', scene: 'arabia', aka: 'Omani', regions: 'Dhofar, Salalah, Jebel Akhdar, Jabal Akhdar' },

  // South and East Asia
  {
    name: 'India', scene: 'asia', aka: 'Indian',
    regions: `Karnataka, Kerala, Tamil Nadu, Andhra Pradesh, Odisha, Orissa, Coorg, Kodagu, Chikmagalur, Chikkamagaluru, Chikmagaluru, Chickmagalur, Baba Budan, Bababudan, Bababudangiri, Baba Budangiri, Hassan, Sakleshpur, Manjarabad, Biligiri, Biligirirangana, BR Hills, Biligiris, Wayanad, Wynad, Wayanaad, Travancore, Idukki, Nelliyampathy, Nelliampathy, Palakkad, Nilgiri, Nilgiris, Anamalai, Anamallais, Valparai, Pulney, Pulneys, Palani, Shevaroy, Shevaroys, Yercaud, Kodaikanal, Araku, Araku Valley, Paderu, Koraput, Malabar, Monsooned Malabar, Monsoon Malabar, Mysore, Mudigere, Madikeri, Meghalaya, Nagaland, Manipur, Mizoram, Assam, Tripura, Arunachal Pradesh, Sikkim, Darjeeling, Kalimpong, Mysuru, Alluri Sitharama Raju, Visakhapatnam`,
    within: 'Alluri Sitharama Raju: Araku, Araku Valley, Paderu',
    renamed: 'Orissa: Odisha; Coorg: Kodagu; Mysore: Mysuru',
  },
  { name: 'Sri Lanka', scene: 'asia', aka: 'Ceylon, Sri Lankan', regions: 'Kandy, Nuwara Eliya, Matale, Badulla, Hatton, Ella Sri Lanka, Kotmale, Kegalle, Uva, Central Province, Sabaragamuwa, Ratnapura' },
  { name: 'Nepal', scene: 'asia', aka: 'Nepali, Nepalese', regions: 'Gulmi, Palpa, Syangja, Kaski, Lalitpur, Kavre, Kavrepalanchok, Kabhrepalanchok, Nuwakot, Sindhupalchok, Sindhupalchowk, Ilam, Gorkha, Lamjung, Arghakhanchi, Parbat, Baglung, Pokhara, Tanahun, Illam, Dhading, Okhaldhunga, Kathmandu, Himalaya, Himalayas, Himalayan, Koshi, Bagmati, Gandaki, Lumbini, Karnali, Madhesh, Sudurpashchim' },
  { name: 'Bhutan', scene: 'asia', regions: 'Samtse, Tsirang, Sarpang, Dagana, Chukha, Zhemgang, Pemagatshel, Samdrup Jongkhar, Trongsa' },
  { name: 'Bangladesh', scene: 'asia', regions: 'Bandarban, Khagrachari, Rangamati, Chittagong Hill Tracts, Chittagong, Chattogram, Tangail, Madhupur, Moulvibazar', renamed: 'Chittagong: Chattogram' },
  { name: 'Pakistan', scene: 'asia' },
  {
    name: 'China', scene: 'asia', aka: 'Chinese',
    regions: `Yunnan, Yunan, Pu'er, Puer, Pu'erh, Simao, Baoshan, Lujiangba, Lujiang, Dehong, Mangshi, Lincang, Menglian, Lancang, Jinghong, Xishuangbanna, Banna, Ning'er, Mojiang, Lijiang, Dali, Binchuan, Zhukula, Nujiang, Wenshan, Honghe, Hainan, Fushan, Wanning, Xinglong, Chengmai, Baisha, Qiongzhong, Fujian, Guangxi, Guangdong, Sichuan, Panzhihua, Tibet, Medog, Xizang, Guizhou, Chongqing`,
    renamed: 'Simao: Pu\'er',
  },
  { name: 'Taiwan', scene: 'asia', aka: 'Taiwanese, Formosa', regions: 'Alishan, Ali Shan, Gukeng, Yunlin, Huashan, Chiayi, Nantou, Guoxing, Tainan, Dongshan, Pingtung, Taitung, Hualien, Taichung, Kaohsiung, Changhua, Miaoli, New Taipei' },
  { name: 'Japan', scene: 'farm', aka: 'Japanese', regions: 'Okinawa, Ogasawara, Bonin Islands, Tokunoshima, Amami, Kagoshima, Yakushima, Okinoerabu, Ishigaki' },
  { name: 'South Korea', scene: 'farm', aka: 'Korea', regions: 'Goheung, Jeju, Gangneung, Gangwon, South Jeolla, Jeollanam-do' },
  {
    name: 'Vietnam', scene: 'asia', aka: 'Viet Nam, Việt Nam, Vietnamese',
    regions: `Đắk Lắk, Dak Lak, Daklak, Đắc Lắc, Buôn Ma Thuột, Buon Me Thuot, Buon Ma Thuot, Krông Năng, Krông Pắc, Lâm Đồng, Lam Dong, Đà Lạt, Dalat, Da Lat, Cầu Đất, Cau Dat, Lạc Dương, Lang Biang, Langbiang, Bảo Lộc, Di Linh, Đức Trọng, Đơn Dương, Gia Lai, Pleiku, Chư Prông, Kon Tum, Kontum, Măng Đen, Đắk Hà, Đắk Nông, Dak Nong, Central Highlands Vietnam, Tây Nguyên, Sơn La, Son La, Mường Ảng, Điện Biên, Dien Bien, Quảng Trị, Quang Tri, Khe Sanh, Hướng Hóa, Huong Hoa, Nghệ An, Nghe An, Thanh Hóa, Yên Bái, Lai Châu, Hòa Bình, Đồng Nai, Bình Phước, Bà Rịa, Vũng Tàu, A Lưới, Quảng Nam, Quảng Ngãi, Đà Nẵng, Lào Cai, Phú Thọ, Huế, Thừa Thiên Huế, Ho Chi Minh City, Phú Yên, Bình Định, Bình Thuận`,
    within: 'Lâm Đồng: Đắk Nông, Bình Thuận; Quảng Ngãi: Kon Tum, Măng Đen, Đắk Hà; Gia Lai: Bình Định; Đắk Lắk: Phú Yên; Đồng Nai: Bình Phước; Ho Chi Minh City: Bà Rịa, Vũng Tàu; Đà Nẵng: Quảng Nam; Lào Cai: Yên Bái; Phú Thọ: Hòa Bình; Huế: A Lưới',
    renamed: 'Thừa Thiên Huế: Huế',
  },
  { name: 'Laos', scene: 'asia', aka: 'Lao, Laotian, Lao PDR', regions: 'Bolaven, Boloven, Bolaven Plateau, Boloven Plateau, Paksong, Pakxong, Pakse, Champasak, Champassak, Sekong, Salavan, Saravan, Attapeu, Thateng, Phongsaly, Phongsali, Luang Prabang, Luang Namtha, Houaphanh, Houaphan, Xieng Khouang, Xiangkhouang, Oudomxay, Huaphan, Xaignabouli, Sayaboury, Savannakhet, Khammouane, Bolikhamxay, Bokeo, Vientiane, Xaisomboun' },
  { name: 'Cambodia', scene: 'asia', aka: 'Cambodian, Kampuchea', regions: 'Mondulkiri, Mondolkiri, Ratanakiri, Rattanakiri, Pailin, Kampong Cham, Bokor, Tboung Khmum, Stung Treng, Battambang, Kampot, Koh Kong' },
  { name: 'Thailand', scene: 'asia', aka: 'Thai, Siam', regions: `Chiang Rai, Chiang Mai, Chiangmai, Chiangrai, Doi Chang, Doi Chaang, Doi Tung, Doi Saket, Doi Inthanon, Doi Pangkhon, Doi Pang Khon, Doi Wawee, Doi Phahee, Pha Hi, Pha Mee, Pha Hee, Doi Mae Salong, Mae Salong, Mae Suai, Mae Hong Son, Mae Chaem, Mae Taeng, Omkoi, Galyani Vadhana, Khun Lao, Thep Sadet, Lampang, Lamphun, Nan Province, Phrae, Tak Province, Phetchabun, Phayao, Khao Kho, Loei, Nakhon Ratchasima, Wang Nam Khiao, Chumphon, Ranong, Surat Thani, Krabi, Nakhon Si Thammarat, Khao Thalu, Uttaradit, Kanchanaburi, Sukhothai, Trang, Satun, Songkhla, Yala, Narathiwat, Phang Nga, Ubon Ratchathani` },
  { name: 'Myanmar', scene: 'asia', aka: 'Burma, Burmese', regions: 'Shan, Shan State, Southern Shan, Ywangan, Pyin Oo Lwin, Pyin U Lwin, Maymyo, Mandalay, Mogok, Naung Cho, Nawnghkio, Hopong, Pinlaung, Pindaya, Taunggyi, Kalaw, Kyaukme, Lashio, Chin State, Chin Hills, Kachin, Kayin, Karen State, Thandaunggyi, Thandaung, Kayah, Sagaing, Mon State, Rakhine, Bago, Magway, Tanintharyi', renamed: 'Maymyo: Pyin Oo Lwin; Karen State: Kayin' },

  // Maritime Southeast Asia
  {
    name: 'Indonesia', scene: 'indonesia', aka: 'Indonesian',
    regions: `Sumatra, Sumatera, Sumatran, Aceh, Gayo, Takengon, Bener Meriah, Aceh Tengah, Gayo Lues, Mandheling, Mandailing, Mandaling, Mandehling, Lintong, Lintong Nihuta, Lake Toba, Toba, Batak, Sidikalang, Dairi, Sipirok, Simalungun, Samosir, Tapanuli, Humbang Hasundutan, Karo, Kerinci, Jambi, Solok, Solok Radjo, Solok Rajo, Alahan Panjang, Minang, Minangkabau, Pasaman, Agam, Lampung, Bengkulu, Rejang Lebong, Kepahiang, Pagar Alam, Pagaralam, Semendo, Lahat, Ankola,
      Java, Jawa, Ijen, Bondowoso, Jampit, Blawan, Banyuwangi, Malang, Dampit, Semeru, Argopuro, Kediri, Jember, West Java, East Java, Central Java, Jawa Barat, Sunda, Preanger, Priangan, Pangalengan, Ciwidey, Garut, Gunung Halu, Bandung, Malabar Mountain, Puntang, Gunung Puntang, Manglayang, Sumedang, Cianjur, Kuningan, Temanggung, Wonosobo, Dieng, Banjarnegara, Merapi, Merbabu, Ungaran, Muria, Kalimantan, North Sumatra, West Sumatra, South Sumatra, Riau, Bangka Belitung, Banten, Yogyakarta`,
    except: {
      wallacea: `North Sulawesi, South Sulawesi, West Sulawesi, Central Sulawesi, Southeast Sulawesi, East Nusa Tenggara, West Nusa Tenggara, Sulawesi, Celebes, Toraja, Tana Toraja, Toraja Utara, Kalosi, Enrekang, Mamasa, Gowa, Sinjai, Bantaeng, Luwu, Seko, Polewali Mandar, Minahasa, Kotamobagu, Rantepao, Rantekarua, Sapan, Bittuang, Pulu Pulu,
        Bali, Balinese, Kintamani, Pupuan, Bangli, Munduk, Flores, Bajawa, Ngada, Manggarai, Ruteng, Ende, Wologai, Maumere, Colol, Sumbawa, Tambora, Lombok, Sembalun, Rinjani, Sumba, West Timor, Soe, Alor, Nusa Tenggara, Maluku, Moluccas, Komodo, Lembata`,
      newguinea: 'Highland Papua, Papua Pegunungan, Central Papua, Papua Tengah, South Papua, Papua Selatan, Southwest Papua, Papua Barat Daya, Papua, West Papua, Papua Barat, Wamena, Jayawijaya, Baliem, Baliem Valley, Dogiyai, Moanemani, Paniai, Lanny Jaya, Pegunungan Bintang, Arfak, Nabire, Yahukimo, Tolikara, Puncak Jaya, Irian Jaya',
    },
    within: 'Highland Papua: Wamena, Jayawijaya, Baliem, Baliem Valley, Lanny Jaya, Pegunungan Bintang, Yahukimo, Tolikara; Central Papua: Dogiyai, Moanemani, Paniai, Nabire, Puncak Jaya; West Sulawesi: Mamasa, Polewali Mandar',
    renamed: 'Celebes: Sulawesi; Irian Jaya: Papua',
  },
  { name: 'Malaysia', scene: 'indonesia', aka: 'Malaysian, Malaya', regions: 'Sabah, Sarawak, Tenom, Ranau, Kinabalu, Borneo, Johor, Batu Pahat, Kluang, Muar, Selangor, Banting, Cameron Highlands, Perak, Kedah, Pahang, Penang, Kelantan, Terengganu, Negeri Sembilan, Melaka' },
  { name: 'Brunei', scene: 'indonesia' },
  { name: 'Timor-Leste', scene: 'wallacea', aka: 'East Timor, Timor Leste, Timor Lorosae, Timor, Timorese', regions: 'Ermera, Letefoho, Atsabe, Hatolia, Railaco, Gleno, Aileu, Ainaro, Maubisse, Maubesse, Hatobuilico, Hatu Builico, Liquiçá, Liquica, Manufahi, Same Timor, Turiscai, Bobonaro, Maliana, Cova Lima, Covalima, Suai, Lekisi, Eraulo, Goulala, Ducurai, Ramelau, Dili, Baucau, Viqueque, Manatuto, Lautém, Oecusse' },
  {
    name: 'Philippines', scene: 'wallacea', aka: 'Philippine, Filipino, Pilipinas',
    regions: `Benguet, Atok, Tublay, Kapangan, La Trinidad, Baguio, Cordillera Philippines, Cordilleras Philippines, Sagada, Mountain Province, Bontoc, Kalinga, Ifugao, Abra, Apayao, Luzon, Batangas, Lipa, Kapeng Barako, Barako, Cavite, Amadeo, Silang, Laguna, Quezon, Mindoro, Negros, Panay, Iloilo, Bohol, Cebu, Palawan, Mindanao, Davao, Mount Apo, Mt Apo, Bukidnon, Kitanglad, Kalatungan, Miarayon, Talakag, Matutum, Mount Matutum, South Cotabato, Sultan Kudarat, Kulaman, Kalamansig, Lebak, Maguindanao, Sulu, Kahawa Sug, Basilan, Tawi-Tawi, Zamboanga, Misamis Oriental, Sitio Belis, Cotabato, Balutakay, Sibulan, Davao de Oro, Compostela Valley, Davao del Sur, Davao del Norte, Davao Oriental, Davao Occidental, Maguindanao del Norte, Maguindanao del Sur, Bangsamoro, Lanao del Sur, Lanao del Norte, Sarangani, North Cotabato, Nueva Vizcaya, Negros Island Region, Negros Occidental, Negros Oriental, Aklan, Antique, Capiz`,
    renamed: 'Compostela Valley: Davao de Oro; Maguindanao: Maguindanao del Norte, Maguindanao del Sur; North Cotabato: Cotabato',
  },

  // Australia and the Pacific
  {
    name: 'Papua New Guinea', scene: 'newguinea', aka: 'PNG, P.N.G., Papua Nueva Guinea, New Guinea',
    regions: `Eastern Highlands, Western Highlands, Southern Highlands, Goroka, Kainantu, Okapa, Purosa, Arokara, Aiyura, Lufa, Unggai, Henganofi, Asaro, Bena Bena, Mount Hagen, Mt Hagen, Hagen, Waghi, Wahgi, Wahgi Valley, Waghi Valley, Baisu, Jiwaka, Banz, Minj, Kindeng, Kunjin, Sigri, Kimel, Ulya, Bunum Wo, Chimbu, Simbu, Kundiawa, Kerowagi, Enga, Wapenamanda, Morobe, Lae, Wau Valley, Bulolo, Madang, East Sepik, Maprik, Sepik, Oro Province, Milne Bay, New Britain, New Ireland, Bougainville, Tairora, Timuza, Nebilyer, Kuta Papua, Tambul, Marawaka, Obura, Wonenara, Elimbari, Keto Tapasi, Carpenter Estate, Hela, East New Britain, West New Britain, West Sepik, Sandaun, Manus`,
    within: 'Jiwaka: Banz, Minj',
  },
  { name: 'Australia', scene: 'newguinea', aka: 'Australian', regions: 'Queensland, Atherton, Atherton Tablelands, Mareeba, Cairns, Byron Bay, Northern Rivers, New South Wales, NSW, Nimbin, Sunshine Coast, Norfolk Island, Christmas Island, Lismore, Lennox Head' },
  { name: 'New Caledonia', scene: 'farm', aka: 'Nouvelle-Calédonie', regions: 'Leroy, Laurina New Caledonia, Sarraméa, Nouméa' },
  { name: 'Solomon Islands', scene: 'farm', regions: 'Guadalcanal, Malaita, Makira' },
  { name: 'Vanuatu', scene: 'farm', regions: 'Tanna, Tafea' },
  {
    name: 'Hawaii', scene: 'hawaii', aka: 'Hawaiʻi, Hawaiian, Hawaiian Islands',
    regions: `Big Island, Kona, North Kona, South Kona, Kona Coast, Kaʻū, Ka'u, Puna, Hāmākua, Hilo, Kohala, Hualālai, Mauna Loa, Mauna Kea, Kealakekua, Captain Cook, Holualoa, Hōnaunau, Kainaliu, Keauhou, Hōlualoa, Pāhala, Nāʻālehu, Kaʻū Coffee, Volcano Village, Maui, Kula, Hāna, Kāʻanapali, Kaanapali, Kīpahulu, Haleakalā, Haiku Maui, Kauaʻi, Kauai, Kalāheo, ʻEleʻele, Oʻahu, Oahu, Waialua, Wahiawā, North Shore, Molokaʻi, Molokai, Kualapuʻu, Lānaʻi`,
  },
  { name: 'Guam', scene: 'farm', regions: 'Mariana Islands, Northern Mariana Islands, Saipan' },
  { name: 'Fiji', scene: 'farm', aka: 'Fijian', regions: 'Viti Levu, Vanua Levu, Sigatoka, Taveuni' },
  { name: 'Samoa', scene: 'farm', aka: 'Samoan', regions: "American Samoa, Savai'i, Upolu" },
  { name: 'Tonga', scene: 'farm', aka: 'Tongan', regions: "Tongatapu, Vava'u, 'Eua" },
  { name: 'French Polynesia', scene: 'farm', aka: 'Polynésie française', regions: 'Tahiti, Raiatea, Huahine, Tahaa, Marquesas, Austral Islands' },
  { name: 'Cook Islands', scene: 'farm', regions: 'Atiu, Rarotonga' },
  { name: 'California', scene: 'farm', aka: 'Californian', regions: 'Goleta, Santa Barbara, Ventura, San Diego, Temecula, Frinj, Good Land Organics' },

  // Mexico and Central America
  {
    name: 'Mexico', scene: 'cloudforest', aka: 'México, Mexican, Méjico',
    regions: `Oaxaca, Chiapas, Veracruz, Puebla, Guerrero, Nayarit, Jalisco, Hidalgo, San Luis Potosí, Colima, Michoacán, Estado de México, Querétaro, Morelos, Tabasco, Pluma Hidalgo, Pluma, Sierra Mazateca, Huautla, Mazateca, Mixteca, Mixe, Sierra Norte, Sierra Juárez, Sierra Sur, Costa Oaxaca, Loxicha, Pochutla, Juquila, Putla, Tlaxiaco, Chatino, Zapotec, Yogondoy, Santa María Yucuhiti, Cañada, Ozolotepec, Eloxochitlán,
      Soconusco, Tapachula, Jaltenango, Ángel Albino Corzo, La Concordia, Sierra Madre de Chiapas, El Triunfo, Motozintla, Siltepec, Bella Vista, Chenalhó, San Cristóbal de las Casas, Ocosingo, Yajalón, Tenejapa, Tzeltal, Tzotzil, Comitán, La Independencia, Unión Juárez, Tacaná, Altura Tapachula, Simojovel, Chilón, Oxchuc, Frailesca, Cacahoatán,
      Coatepec, Xalapa, Jalapa Veracruz, Huatusco, Córdoba Veracruz, Zongolica, Ixhuatlán, Xico, Teocelo, Naolinco, Chocamán, Orizaba, Zozocolco, Papantla, Altura Coatepec, Cuetzalan, Xicotepec, Huauchinango, Hueytamalco, Sierra Negra, Zihuateutla, Atoyac, Atoyac de Álvarez, Costa Grande, Iliatenco, Malinaltepec, Xilitla, Tamazunchale, Tenango de Doria, Huehuetla, Ruiz, Compostela, El Cuarenteño, Amatepec, Temascaltepec, Sultepec, Talpa, Cuautitlán de García Barragán, Tlatlauquitepec`,
  },
  {
    name: 'Guatemala', scene: 'cloudforest', aka: 'Guatemalan, Guate',
    regions: `Antigua, Huehuetenango, Huehue, Atitlán, Lake Atitlán, Cobán, Fraijanes, San Marcos, Acatenango, Nuevo Oriente, New Oriente, Alta Verapaz, Baja Verapaz, Quiché, El Quiché, Nebaj, Ixil, Chajul, Sololá, Santiago Atitlán, San Juan La Laguna, San Lucas Tolimán, San Pedro La Laguna, San Pedro Necta, Chimaltenango, San Martín Jilotepeque, San Miguel Dueñas, Ciudad Vieja, Santa María de Jesús, Sacatepéquez, Escuintla, Palín, Amatitlán, Suchitepéquez, Retalhuleu, Quetzaltenango, Quetzaltenango Xela, Colomba, Totonicapán, Jalapa, Mataquescuintla, Santa Rosa, Barberena, Cuilapa, Jutiapa, Chiquimula, Olopa, Esquipulas, Zacapa, Sierra de las Minas, El Progreso, Purulhá, Izabal, Petén, La Libertad, Jacaltenango, Barillas, Santa Cruz Barillas, Todos Santos, Todos Santos Cuchumatán, La Democracia, San Antonio Huista, Santa Ana Huista, Cuilco, Unión Cantinil, Chimaltenango, Tajumulco, Tacaná, Pochuta, Patzún, San José Pinula, Santa Catarina Pinula, Palencia, Agua Volcano, Volcán de Agua, Volcán de Fuego, Flores, Bella Vista`,
  },
  { name: 'Belize', scene: 'cloudforest', aka: 'Belizean', regions: 'Cayo, Gallon Jug, Orange Walk, Toledo District, Stann Creek' },
  {
    name: 'Honduras', scene: 'cloudforest', aka: 'Honduran, Hondureño',
    regions: `Copán, Opalaca, Montecillos, Comayagua, Agalta, El Paraíso, Santa Bárbara, Marcala, La Paz, Intibucá, La Esperanza, Lempira, Gracias, Ocotepeque, Corquín, Santa Rosa de Copán, Olancho, Juticalpa, Catacamas, Francisco Morazán, Yoro, Cortés, Atlántida, Danlí, Trojes, El Cielito, El Cedral, Las Flores, San Luis Planes, Santa Lucía Honduras, Peña Blanca, Lago de Yojoa, Lake Yojoa, Siguatepeque, San Vicente Santa Bárbara, La Unión, San Juan Intibucá, San Sebastián, Masaguara, Chinacla, Santa Elena, Santiago de Puringla, Cabañas, Celaque, Erandique, San Marcos, Mogola, Pacavita, Choluteca`,
  },
  {
    name: 'El Salvador', scene: 'cloudforest', aka: 'Salvadoran, Salvadorean, Salvador',
    regions: `Santa Ana, Santa Ana Volcano, Ilamatepec, Apaneca, Apaneca-Ilamatepec, Ahuachapán, Ataco, Concepción de Ataco, Juayúa, Sonsonate, Salcoatitán, Nahuizalco, Chalchuapa, Alotepec-Metapán, Alotepeque, Alotepec, Metapán, Chalatenango, La Palma, San Ignacio, Citalá, El Pital, El Bálsamo, Bálsamo-Quezaltepec, Quezaltepec, La Libertad, Santa Tecla, Comasagua, Tepecoyo, Jayaque, San Salvador, Chichontepec, San Vicente, Cuscatlán, Tecapa-Chinameca, Chinameca, Tecapa, Berlín, Alegría, Usulután, Santiago de María, San Miguel, Cacahuatique, Ciudad Barrios, Morazán, Perquín, Izalco, Cerro Verde, La Paz, La Unión, Cabañas`,
  },
  {
    name: 'Nicaragua', scene: 'cloudforest', aka: 'Nicaraguan, Nicaragüense',
    regions: `Jinotega, Matagalpa, Nueva Segovia, Segovia, Las Segovias, Segovias, Dipilto, Jalapa, Mozonte, San Fernando, Ocotal, Quilalí, Murra, Estelí, Madriz, Somoto, San Juan del Río Coco, Telpaneca, Las Sabanas, Boaco, Pueblo Nuevo, Condega, San Rafael del Norte, La Concordia, San Sebastián de Yalí, Yalí, Pantasma, Wiwilí, El Cuá, San José de Bocay, Bocay, Peñas Blancas, La Dalia, El Tuma, San Ramón, Esquipulas, Rancho Grande, Waslala, Carazo, Masaya, Managua, Granada, Mombacho, Rivas, Ometepe, Chinandega, Datanlí, El Diablo, Apanás, North Caribbean Coast, South Caribbean Coast, RAAN, RAAS, Río San Juan`,
    renamed: 'RAAN: North Caribbean Coast; RAAS: South Caribbean Coast',
  },
  {
    name: 'Costa Rica', scene: 'cloudforest', aka: 'Costa Rican, Costarricense',
    regions: `Tarrazú, Tarrazu, San Marcos de Tarrazú, San Marcos, Los Santos, Dota, Santa María de Dota, León Cortés, San Pablo de León Cortés, San Lorenzo de Tarrazú, Frailes, West Valley, Valle Occidental, Occidental Valley, Naranjo, San Ramón, Grecia, Palmares, Atenas, Sarchí, Zarcero, Alfaro Ruiz, Lourdes de Naranjo, Llano Bonito, Central Valley, Valle Central, Barva, Heredia, Santa Bárbara de Heredia, San Rafael de Heredia, Alajuela, Poás, Sabanilla de Alajuela, San Isidro, Escazú, Santa Ana, Acosta, Aserrí, Puriscal, Tres Ríos, La Unión, Cartago, Brunca, Pérez Zeledón, Chirripó, San Isidro del General, Coto Brus, San Vito, Buenos Aires, Biolley, Orosi, Paraíso, Turrialba, Jiménez, Aquiares, Santa Teresita, Guanacaste, Nicoya, Hojancha, Tilarán, Nandayure, Abangares, Monteverde, Santa Elena, San Carlos, Copey, Canet, San Jerónimo de Naranjo, San Antonio de León Cortés, San José Province, Puntarenas, Limón, Valverde Vega`,
    renamed: 'Alfaro Ruiz: Zarcero; Valverde Vega: Sarchí',
  },
  {
    name: 'Panama', scene: 'cloudforest', aka: 'Panamá, Panamanian, Panameño',
    regions: `Boquete, Chiriquí, Volcán, Volcán Barú, Barú, Renacimiento, Santa Clara, Río Sereno, Tierras Altas, Cerro Punta, Bambito, Paso Ancho, Jaramillo, Alto Quiel, Quiel, Los Naranjos, Horqueta, Palmira, Alto Lino, El Salto, Bajo Mono, Volcancito, Cañas Verdes, Piedra Candela, Jurutungo, Silla de Pando, Santa Fe, Veraguas, Coclé, El Valle de Antón, Bocas del Toro, Ngöbe-Buglé, Capira, Panama Oeste, Ngäbe, Colón, Potrerillos`,
    within: 'Tierras Altas: Volcán, Cerro Punta, Bambito, Paso Ancho; Panama Oeste: Capira',
  },

  // The Caribbean
  { name: 'Jamaica', scene: 'caribbean', aka: 'Jamaican', regions: 'Blue Mountain, Blue Mountains, Blue Mountain Peak, Mavis Bank, Clifton Mount, Wallenford, High Mountain, Low Mountain, Mandeville, Christiana, St Andrew, Saint Andrew, St Thomas, Saint Thomas, Portland Parish, Clydesdale, Cinchona, Flamstead, Old Tavern, Manchester Parish, Clarendon Parish, Saint Catherine, Saint Elizabeth, Saint Ann, Trelawny' },
  { name: 'Cuba', scene: 'caribbean', aka: 'Cuban', regions: 'Sierra Maestra, Guantánamo, Santiago de Cuba, Baracoa, Maisí, El Escambray, Escambray, Cienfuegos, Sancti Spíritus, Villa Clara, Trinidad de Cuba, Pinar del Río, Sierra del Rosario, Sierra de los Órganos, Guisa, Granma, Holguín, Artemisa, Turquino, Camagüey, Mayabeque' },
  { name: 'Dominican Republic', scene: 'caribbean', aka: 'Dominican Rep, República Dominicana, Dominican, Santo Domingo', regions: 'Barahona, Jarabacoa, Constanza, La Vega, Ocoa, San José de Ocoa, Cibao, Cibao Altura, Santiago de los Caballeros, San Cristóbal, San Juan de la Maguana, Azua, Peravia, Baní, Bahoruco, Neiba, Neyba, Polo, Cordillera Central, Cordillera Septentrional, Juncalito, Jánico, San José de las Matas, Bonao, Monseñor Nouel, Hondo Valle, Elías Piña, Valdesia, Padre Las Casas, Pedernales, Puerto Plata, Espaillat, Salcedo, Hermanas Mirabal, Atlántico, Encanto, María Trinidad Sánchez, Sánchez Ramírez, Santiago Rodríguez, Dajabón', renamed: 'Salcedo: Hermanas Mirabal' },
  { name: 'Haiti', scene: 'caribbean', aka: 'Haïti, Ayiti, Haitian', regions: "Thiotte, Belle Anse, Dondon, Marmelade, Plaisance, Cap-Haïtien, Mirebalais, Savanette, Baptiste, Kenscoff, Fond-des-Nègres, Grand'Anse, Grande-Anse, Jérémie, Beaumont, Jacmel, La Selle, Artibonite, Saint-Michel, Grande Rivière du Nord, Haitian Bleu, Les Cayes, Port-de-Paix, Cahos, Nippes, Sud-Est, Nord-Est, Nord-Ouest" },
  { name: 'Puerto Rico', scene: 'caribbean', aka: 'Puerto Rican, Puertorriqueño, Borinquen', regions: 'Yauco, Yauco Selecto, Adjuntas, Lares, Jayuya, Maricao, Utuado, Ciales, Las Marías, San Sebastián, Mayagüez, Ponce, Guayanilla, Orocovis, Villalba, Sabana Grande, San Germán, Moca, Castañer, Barranquitas, Naranjito, Peñuelas, Añasco, Juana Díaz, Morovis, Comerío' },
  { name: 'Trinidad and Tobago', scene: 'caribbean', aka: 'Trinidad, Tobago, Trinidad & Tobago', regions: 'Lopinot, Northern Range, Gran Couva, Brasso Seco' },
  { name: 'Guadeloupe', scene: 'caribbean', regions: 'Bonifieur, Basse-Terre, Vieux-Habitants, Saint-Claude, Gourbeyre' },
  { name: 'Martinique', scene: 'caribbean', regions: 'Case-Pilote, Le Prêcheur' },
  { name: 'Dominica', scene: 'caribbean', regions: 'Roseau' },
  { name: 'Grenada', scene: 'caribbean' },
  { name: 'Saint Lucia', scene: 'caribbean', aka: 'St Lucia, St. Lucia' },
  { name: 'Saint Vincent and the Grenadines', scene: 'caribbean', aka: 'Saint Vincent, St Vincent, St. Vincent, Grenadines' },
  { name: 'Montserrat', scene: 'caribbean' },

  // South America
  {
    name: 'Colombia', scene: 'andes', aka: 'Colombian, Colombiano',
    regions: `Huila, Pitalito, Garzón, La Plata, San Agustín, Acevedo, Palestina, Gigante, Timaná, Algeciras, Suaza, Bruselas, Isnos, San José de Isnos, Oporapa, Saladoblanco, La Argentina, Tarqui, Guadalupe, Íquira, Neiva, Pital, El Pital, Elías, Agrado, Santa María Huila, Rivera, Campoalegre, San Adolfo, Tello,
      Nariño, Buesaco, La Unión, Consacá, Sandoná, San Lorenzo, Samaniego, Chachagüí, Pasto, Yacuanquer, El Tambo, Tablón de Gómez, El Tablón, Génova, Colón Génova, San Pablo, San Bernardo, Taminango, Arboleda, Albán, La Florida, Ancuya, Linares, La Llanada, Aponte, Cumbitara, Galeras,
      Tolima, Planadas, Gaitania, Chaparral, Ibagué, Rioblanco, Ataco, Líbano, Fresno, Herveo, Cajamarca, Rovira, San Antonio, Roncesvalles, Villarrica, Dolores, Icononzo, Bilbao, Las Hermosas, Anzoátegui, Santa Isabel, Villahermosa, Casabianca, Ortega,
      Cauca, Popayán, Inzá, Tierradentro, Páez, Timbío, Piendamó, Cajibío, Morales, Caldono, Caloto, Toribío, Silvia, Santander de Quilichao, Sotará, Balboa, Argelia, Rosas, Bolívar, Almaguer, La Sierra, La Vega, San Sebastián, Totoró, Suárez, Mercaderes, Belalcázar, Pedregal, Puracé, El Bordo,
      Antioquia, Medellín, Jardín, Jericó, Ciudad Bolívar, Andes, Salgar, Concordia, Betania, Betulia, Urrao, Támesis, Fredonia, Santa Bárbara, Abejorral, Sonsón, Caicedo, Hispania, Venecia, Titiribí, Amagá, Caramanta, Pueblorrico, Tarso, Ituango, Dabeiba, Giraldo, Buriticá, Anzá, Yolombó, Gómez Plata, Santa Rosa de Osos, San Vicente Ferrer,
      Risaralda, Pereira, Santa Rosa de Cabal, Santuario, Apía, Belén de Umbría, Pueblo Rico, Quinchía, Marsella, Dosquebradas, Guática, Mistrató, Balboa Risaralda, La Celia, La Virginia,
      Quindío, Armenia, Calarcá, Circasia, Filandia, Salento, Montenegro, Quimbaya, Pijao, Buenavista, Córdoba, Génova Quindío, La Tebaida,
      Caldas, Manizales, Chinchiná, Palestina Caldas, Villamaría, Neira, Aguadas, Pácora, Salamina, Aranzazu, Riosucio, Supía, Anserma, Viterbo, Belalcázar Caldas, Manzanares, Pensilvania, Marquetalia, Samaná, Eje Cafetero, Coffee Axis, Coffee Triangle,
      Valle del Cauca, Valle de Cauca, Trujillo, Caicedonia, Sevilla, Tuluá, Buga, Restrepo, Dagua, Cali, El Cairo, El Águila, Ansermanuevo, Argelia Valle, Versalles, Riofrío, Calima, Darién, Ginebra, El Cerrito, Florida Valle, Pradera, La Cumbre, Alcalá, Ulloa, Cartago,
      Santander, Bucaramanga, Mesa de los Santos, San Gil, Socorro, Aratoca, Curití, Charalá, Zapatoca, Barichara, El Socorro, Norte de Santander, Toledo, Cúcuta, Ocaña, Ragonvalia, Chinácota, Salazar de las Palmas, Bochalema, Durania, Convención, Teorama,
      Cundinamarca, Tequendama, Viotá, Fusagasugá, La Mesa, Sasaima, Villeta, La Palma, Quipile, Tibacuy, Anolaima, Nilo, El Colegio, Boyacá, Moniquirá, Miraflores, Garagoa, Zetaquira, Muzo, Chitaraque, Berbeo, Somondoco,
      Sierra Nevada, Sierra Nevada de Santa Marta, Santa Marta, Magdalena, Ciénaga, Minca, Aracataca, Fundación, Arhuaco, Kogi Santa Marta, César, Cesar, Pueblo Bello, Valledupar, Perijá, Agustín Codazzi, La Jagua, La Guajira, Caquetá, Florencia, Casanare, Meta, Mesetas, Lejanías, Putumayo, Chocó, El Carmen de Atrato, Arauca, Tame, Bolívar Colombia, Guaviare, Vichada, Bogotá`,
  },
  {
    name: 'Ecuador', scene: 'andes', aka: 'Ecuadorian, Ecuadorean, Ecuatoriano',
    regions: `Loja, Pichincha, Imbabura, Intag, Zamora Chinchipe, Zamora-Chinchipe, Zumba, Palanda, El Oro, Zaruma, Piñas, Portovelo, Balsas, Marcabelí, Manabí, Jipijapa, Carchi, Galápagos, Santa Cruz Galápagos, San Cristóbal Galápagos, Azuay, Cañar, Bolívar Ecuador, Cotopaxi, Los Ríos, Guayas, Santa Elena Ecuador, Santo Domingo de los Tsáchilas, Napo, Orellana, Sucumbíos, Pastaza, Morona Santiago, Nanegal, Nanegalito, Mindo, Gualea, Pacto, Puerto Quito, Tabacundo, La Perla, Perucho, Puéllaro, Quilanga, Olmedo, Puyango, Vilcabamba, Gonzanamá, Calvas, Cariamanga, Espíndola, Amaluza, Chaguarpamba, Celica, Sozoranga, Catacocha, Paltas, Cuenca, Quito, Esmeraldas, Chimborazo, Tungurahua`,
  },
  {
    name: 'Peru', scene: 'andes', aka: 'Perú, Peruvian, Peruano',
    regions: `Cajamarca, Jaén, San Ignacio, Chirinos, Huabal, La Coipa, Tabaconas, San José de Lourdes, Las Pirias, Bellavista, Colasay, Santa Cruz, Cutervo, Chota, El Diamante, Namballe, San José del Alto, El Palto,
      Amazonas Peru, Rodríguez de Mendoza, Utcubamba, Lonya Grande, Luya, Bagua, Lamud, Ocumal, Camporredondo, Cusco, Cuzco, Quillabamba, La Convención, Echarati, Echarate, Santa Teresa, Santa Ana Cusco, Maranura, Huayopata, Ocobamba, Yanatile, Quellouno, Vilcabamba, Inkawasi, Incahuasi, Calca, Lares Cusco, Machu Picchu, Machupicchu, Valle Inca, Kimbiri, Pichari, Paucartambo,
      Junín, Satipo, Chanchamayo, La Merced, Perené, Pichanaki, Pichanaqui, San Ramón, Río Negro, Pangoa, San Martín de Pangoa, Mazamari, Vitoc, San Luis de Shuaro, Selva Central, Pasco, Oxapampa, Villa Rica, Pozuzo, San Martín, Moyobamba, Rioja, Lamas, Tarapoto, Alto Mayo, Soritor, Jepelacio, Alonso de Alvarado, Alto Saposoa, Huallaga, Puno, Sandia, Tunkimayo, Tambopata, Putina Punco, San Juan del Oro, Alto Inambari, Inambari, Ayacucho, VRAEM, Apurímac, Huancavelica, Huánuco, Tingo María, Leoncio Prado, Monzón, Ucayali, Loreto Peru, Piura, Ayabaca, Montero, Canchaque, Huancabamba, Lambayeque, Kañaris, Cañaris, Incahuasi Lambayeque, La Libertad, Madre de Dios, Chachapoyas, Áncash, Tumbes, Megantoni`,
  },
  { name: 'Bolivia', scene: 'andes', aka: 'Bolivian, Boliviano', regions: `Caranavi, Yungas, Los Yungas, Nor Yungas, Sud Yungas, Coroico, Coripata, Chulumani, Irupana, La Paz, Inquisivi, Apolo, Apolobamba, Larecaja, Taipiplaya, Teoponte, Palos Blancos, Copacabana, Bolinda, Buena Vista, Samaipata, Santa Cruz de la Sierra, Florida Samaipata, Ichilo, Cochabamba, Chapare, Tarija, Pando, Beni Bolivia, Los Rodríguez, Las Alasitas, El Fuerte, Illimani, Uchumachi, Alto Beni, Chuquisaca` },
  { name: 'Venezuela', scene: 'andes', aka: 'Venezuelan, Venezolano', regions: 'Táchira, Rubio, Mérida, Santa Cruz de Mora, Trujillo, Boconó, Biscucuy, Lara, Sanare, Portuguesa, Chabasquén, Guárico, Barinas, Calderas, Yaracuy, Falcón, Miranda, Aragua, Monagas, Caripe, Sucre, Maracaibo, Tovar, Carabobo, Anzoátegui, Zulia, Machiques, Perijá, Caracas, Cojedes' },
  {
    name: 'Brazil', scene: 'cerrado', aka: 'Brasil, Brazilian, Brasileiro',
    regions: `Minas Gerais, Minas, Sul de Minas, South of Minas, South Minas, Southern Minas, Cerrado, Cerrado Mineiro, Cerrado de Minas, Cerrado Baiano, Matas de Minas, Zona da Mata, Chapada de Minas, Campo das Vertentes, Mantiqueira, Mantiqueira de Minas, Serra da Mantiqueira, Carmo de Minas, Cristina, Pedralva, Conceição das Pedras, Jesuânia, Poço Fundo, Machado, Três Pontas, Três Corações, Varginha, Guaxupé, Nova Resende, Poços de Caldas, Vale da Grama, Vulcânica, Região Vulcânica, Cabo Verde Minas, Campos Altos, Patrocínio, Patos de Minas, Carmo do Paranaíba, Araguari, Monte Carmelo, Rio Paranaíba, Serra do Salitre, São Gotardo, Unaí, Araxá, Ibiraci, Capitólio, Boa Esperança, Ilicínea, Santo Antônio do Amparo, Bom Sucesso, Oliveira, Lavras, Alfenas, Muzambinho, Manhuaçu, Manhumirim, Alto Jequitibá, Araponga, Viçosa, Serra do Caparaó, Caparaó, Alto Caparaó, Espera Feliz, Caiana, Simonésia, Serra Negra Minas, Diamantina, Capelinha, Angelândia, Canastra, Serra da Canastra,
      Mogiana, Alta Mogiana, Média Mogiana, Baixa Mogiana, Franca, Pedregulho, Cristais Paulista, São Paulo, Espírito Santo do Pinhal, São Sebastião da Grama, São João da Boa Vista, Caconde, Garça, Marília, Piraju, Ourinhos, Centro-Oeste Paulista, Serra Negra, Amparo, Santos,
      Bahia, Chapada Diamantina, Piatã, Mucugê, Ibicoara, Barra da Estiva, Planalto da Bahia, Planalto Baiano, Vitória da Conquista, Barra do Choça, Luís Eduardo Magalhães, Barreiras, Atlântico Baiano, Oeste da Bahia, Poções,
      Espírito Santo, Montanhas do Espírito Santo, Montanhas Capixabas, Conilon Capixaba, Castelo, Venda Nova do Imigrante, Domingos Martins, Santa Teresa Espírito Santo, Afonso Cláudio, Brejetuba, Iúna, Dores do Rio Preto, Pedra Menina, São Gabriel da Palha, Linhares, Colatina, Jaguaré, Marechal Floriano, Vargem Alta,
      Paraná, Norte Pioneiro, Norte Pioneiro do Paraná, Londrina, Jacarezinho, Ribeirão Claro, Carlópolis, Pinhalão, Jandaia do Sul, Rio de Janeiro, Varre-Sai, Bom Jardim, Serrana Fluminense, Rondônia, Matas de Rondônia, Cacoal, Amazonas Brazil, Apuí, Acre, Amazônia, Ceará, Baturité, Maciço de Baturité, Pernambuco, Garanhuns, Taquaritinga do Norte, Triunfo, Goiás, Cristalina, Distrito Federal, Brasília, Mato Grosso, Mato Grosso do Sul, Santa Catarina, Pará, Rio Grande do Sul, Tocantins, Roraima, Amapá, Maranhão, Piauí, Rio Grande do Norte, Paraíba, Alagoas, Sergipe`,
  },
  { name: 'Paraguay', scene: 'cerrado', aka: 'Paraguayan', regions: 'Amambay, Alto Paraná, Caaguazú, Canindeyú, Caazapá, Itapúa' },
  { name: 'Argentina', scene: 'cerrado', aka: 'Argentine, Argentinian', regions: 'Misiones, Tucumán, Salta, Jujuy, Orán' },
  { name: 'Guyana', scene: 'cerrado', aka: 'Guyanese', regions: 'Pomeroon, Mabaruma, Pomeroon-Supenaam, Barima-Waini' },
  { name: 'Suriname', scene: 'cerrado', aka: 'Surinam, Surinamese', regions: 'Commewijne, Marowijne, Saramacca, Brokopondo, Sipaliwini' },
  { name: 'French Guiana', scene: 'cerrado', aka: 'Guyane', regions: 'Cayenne' },
];
