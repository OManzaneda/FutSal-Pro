// Catalan Futsal Club, Competition & Venue Directory (FCF / FCFS)
import type { Team, Match } from '../types.ts';
import { ALL_FCF_COMPETITIONS_DIRECTORY } from './fcfCompetitionsDirectory.ts';
import { normalizeMatchDate } from './utils.ts';
import { normalizeAndSortFcfKits } from './kitUtils.ts';

export interface FCFTeamAddressInfo {
  name: string;
  venue: string;
  streetAddress: string;
  city: string;
  postalCode?: string;
  category: string; // Sènior, Juvenil, Cadet, Infantil, Aleví, Benjamí, etc.
  delegation: string; // Barcelona, Girona, Lleida, Tarragona, Catalunya Central, etc.
  latitude: number;
  longitude: number;
  fcfClubId?: string;
  source?: 'app' | 'federation';
}

export const DEFAULT_OFFICIAL_FCF_CLUB_CODE = '15788';
export const OFFICIAL_FCF_CLUB_URL = 'https://www.fcf.cat/ca/clubs/15788';

export function getFederationUrl(): string {
  try {
    return localStorage.getItem('custom_federation_url') || 'https://www.fcf.cat/ca/clubs/15788';
  } catch (e) {
    return 'https://www.fcf.cat/ca/clubs/15788';
  }
}

export function setFederationUrl(url: string) {
  try {
    localStorage.setItem('custom_federation_url', url);
  } catch (e) {}
}

export interface FcfClubCatalogItem {
  id: string;
  fcfClubCode?: string;
  name: string;
  shortName?: string;
  city: string;
  delegation?: string;
  venue: string;
  streetAddress?: string;
  postalCode?: string;
  latitude?: number;
  longitude?: number;
  logoUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  fcfUrl?: string;
  disciplines?: string[]; // '19308236' = Futbol Sala Masculí/Mixt, '24694879' = Futbol Sala Femení
}

// Master catalogue of verified Catalan futsal clubs with official FCF club codes, crests, pavilions and metadata
export const FCF_ALL_CATALAN_CLUBS: FcfClubCatalogItem[] = [
  {
    id: "16877",
    fcfClubCode: "16877",
    name: "DAYTONA.CAT A",
    shortName: "DAYTONA.CAT",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190071_16877_Ciclista_A.png",
    disciplines: ["19308236"]
  },
  {
    id: "28571295",
    fcfClubCode: "28571295",
    name: "CFS FUSTERIA DURANY BALAGUER VEDRUNA A",
    shortName: "CFS FUSTERIA DURANY BALAGUER VEDRUNA",
    city: "INPACSA",
    venue: "PAVELLÓ MPAL. INPACSA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "16914",
    fcfClubCode: "16914",
    name: "TREMP C.F. SALA A",
    shortName: "TREMP C.F. SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188089_16914_TREMP_CFS.B.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "16916",
    fcfClubCode: "16916",
    name: "MAIALS F.S. A",
    shortName: "MAIALS F.S.",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000687595_maialsfs_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "28788442",
    fcfClubCode: "28788442",
    name: "PONENT FUTSAL ALCARRAS A",
    shortName: "PONENT FUTSAL ALCARRAS",
    city: "ALCARRÀS",
    venue: "PAVELLÓ MPAL. D´ALCARRÀS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000889706_ponentfsalqasr_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "19633760",
    fcfClubCode: "19633760",
    name: "EFS BALAGUER COMTAT D'URGELL A",
    shortName: "EFS BALAGUER COMTAT D'URGELL",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816442_efs_balaguer_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "58041665",
    fcfClubCode: "58041665",
    name: "FS SOLSONA TONY'S PIZZA A",
    shortName: "FS SOLSONA TONY'S PIZZA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213553_Escut.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "16854",
    fcfClubCode: "16854",
    name: "MARISTES MONTSERRAT LLEIDA CE. A",
    shortName: "MARISTES MONTSERRAT LLEIDA CE.",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000063310_ESCUT_CLUB_ESPORTIU_MARISTES_MONTSERRAT_LLEIDA.png",
    disciplines: ["19308236"]
  },
  {
    id: "18481893",
    fcfClubCode: "18481893",
    name: "REYCO BURELA FS",
    shortName: "REYCO BURELA FS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000885360_BUREALA.png",
    disciplines: ["19308236"]
  },
  {
    id: "54854364",
    fcfClubCode: "54854364",
    name: "MRB FS MOSTOLES",
    shortName: "MRB FS MOSTOLES",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001132853_mostoles.png",
    disciplines: ["19308236"]
  },
  {
    id: "51324776",
    fcfClubCode: "51324776",
    name: "ZAMBÚ CFS PINATAR CERRAMIENTOS ABATIBLES",
    shortName: "ZAMBÚ CFS PINATAR CERRAMIENTOS ABATIBLES",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001132952_zambu.png",
    disciplines: ["19308236"]
  },
  {
    id: "15496",
    fcfClubCode: "15496",
    name: "CASTREZ FUTSAL SURIS MATARÓ C.E A",
    shortName: "CASTREZ FUTSAL SURIS MATARÓ C.E",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15596",
    fcfClubCode: "15596",
    name: "SALA 5 MARTORELL MCD GRUP A",
    shortName: "SALA 5 MARTORELL MCD GRUP",
    city: "NOU",
    venue: "PAVELLÓ MPAL. NOU",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000009069_escudo_futbol_sala_5_pequeno.png",
    disciplines: ["19308236"]
  },
  {
    id: "39145967",
    fcfClubCode: "39145967",
    name: "GASIFRED ATLÉTICO IBIZA",
    shortName: "GASIFRED ATLÉTICO IBIZA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000827353_images.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "35020430",
    fcfClubCode: "35020430",
    name: "UNIÓN ÁFRICA CEUTI",
    shortName: "UNIÓN ÁFRICA CEUTI",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661679_africa_ceuti.png",
    disciplines: ["19308236"]
  },
  {
    id: "59949136",
    fcfClubCode: "59949136",
    name: "XEREZ TOYOTA NIMAUTO",
    shortName: "XEREZ TOYOTA NIMAUTO",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001322624_XEREZ_FUTSAL.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "35015841",
    fcfClubCode: "35015841",
    name: "FAMILY CASH ALZIRA FS",
    shortName: "FAMILY CASH ALZIRA FS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661613_ALZIRA_FS.png",
    disciplines: ["19308236"]
  },
  {
    id: "31682855",
    fcfClubCode: "31682855",
    name: "ENTRERRIOS AUTOMATIZACIÓN",
    shortName: "ENTRERRIOS AUTOMATIZACIÓN",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000571769_colo_colo.png",
    disciplines: ["19308236"]
  },
  {
    id: "1001",
    fcfClubCode: "1001",
    name: "BARÇA ATLÈTIC B",
    shortName: "BARÇA ATLÈTIC",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000614269_FCB200.png",
    disciplines: ["19308236"]
  },
  {
    id: "18481916",
    fcfClubCode: "18481916",
    name: "CD MELISTAR",
    shortName: "CD MELISTAR",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489288_MELILLA_FS_copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "40568414",
    fcfClubCode: "40568414",
    name: "CD LEGANÉS FS",
    shortName: "CD LEGANÉS FS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000889515_leganes_100.png",
    disciplines: ["19308236"]
  },
  {
    id: "18481912",
    fcfClubCode: "18481912",
    name: "ELPOZO CIUDAD DE MURCIA",
    shortName: "ELPOZO CIUDAD DE MURCIA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489120_ELPOZO_CIUDAD_DE_MURCIA_copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "54854343",
    fcfClubCode: "54854343",
    name: "AVANZA JAÉN PARAÍSO INTERIOR",
    shortName: "AVANZA JAÉN PARAÍSO INTERIOR",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001132852_avanza_jaen.png",
    disciplines: ["19308236"]
  },
  {
    id: "15189",
    fcfClubCode: "15189",
    name: "RAPID SANTA COLOMA FS A",
    shortName: "RAPID SANTA COLOMA FS",
    city: "LA BASTIDA",
    venue: "PAVELLÓ MPAL. LA BASTIDA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000886981_rapidsantacoloma_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "15539",
    fcfClubCode: "15539",
    name: "CFS LES GLÒRIES-AESA A",
    shortName: "CFS LES GLÒRIES-AESA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000281982_1270726_1385433651690962_456132171_o.png",
    disciplines: ["19308236"]
  },
  {
    id: "15316",
    fcfClubCode: "15316",
    name: "ATLÈTIC CATALÀ FS ALIZA ENERGY A",
    shortName: "ATLÈTIC CATALÀ FS ALIZA ENERGY",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000291022_AT_CATALA_logo200x200-page-001.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15339",
    fcfClubCode: "15339",
    name: "AUTOESCOLES ROLAN BADALONA FUTSAL IRIS B",
    shortName: "AUTOESCOLES ROLAN BADALONA FUTSAL IRIS",
    city: "CASAGEMAS",
    venue: "PAVELLÓ MPAL. CASAGEMAS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188122_15339_FUTSAL_IRIS_D.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "16131",
    fcfClubCode: "16131",
    name: "FUTSAL ARENYS DE MAR A",
    shortName: "FUTSAL ARENYS DE MAR",
    city: "PAVELLÓ CEM DEL FONDO DE LES CREUS (Parquet)",
    venue: "PAVELLÓ CEM DEL FONDO DE LES CREUS (Parquet)",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190045_16131_FUTSAL_Arenys_C.png",
    disciplines: ["19308236"]
  },
  {
    id: "15546565",
    fcfClubCode: "15546565",
    name: "CFS CIUTAT DE MATARÓ B",
    shortName: "CFS CIUTAT DE MATARÓ",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268563_mataro.PNG",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "19642091",
    fcfClubCode: "19642091",
    name: "AE BADALONES - PINTURAS CORBACHO A",
    shortName: "AE BADALONES - PINTURAS CORBACHO",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484804_BADALONES_ASSOCIACIo_ESPORTIVA.jpeg_copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "7008607",
    fcfClubCode: "7008607",
    name: "HUMMEL ALELLA FS A",
    shortName: "HUMMEL ALELLA FS",
    city: "ABELARDO VERA",
    venue: "PAVELLÓ MPAL. ABELARDO VERA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000284408_escut.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "25918093",
    fcfClubCode: "25918093",
    name: "GRUPO AR SEGURIDAD FORTALEZA A",
    shortName: "GRUPO AR SEGURIDAD FORTALEZA",
    city: "NOU",
    venue: "PAVELLÓ MPAL. NOU",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000892071_fortaleza_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "16427",
    fcfClubCode: "16427",
    name: "ALUMINIS GONZALEZ FUTSAL PINEDA B",
    shortName: "ALUMINIS GONZALEZ FUTSAL PINEDA",
    city: "FRANCESC NINO BUSCATÓ",
    venue: "PAVELLÓ MPAL. FRANCESC NINO BUSCATÓ",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188245_16427_PINEDA.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "29262258",
    fcfClubCode: "29262258",
    name: "CE SANTA COLOMA FUTSAL A",
    shortName: "CE SANTA COLOMA FUTSAL",
    city: "NOU",
    venue: "PAVELLÓ MPAL. NOU",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485966_SANTA_COLOMA_FUTSAL_copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "47441831",
    fcfClubCode: "47441831",
    name: "ESCOLA PIA MATARO FS A",
    shortName: "ESCOLA PIA MATARO FS",
    city: "PAVELLÓ COL·LEGI ESCOLA PIA MATARÓ",
    venue: "PAVELLÓ COL·LEGI ESCOLA PIA MATARÓ",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963506_00100_0000958311_Escut.png",
    disciplines: ["19308236"]
  },
  {
    id: "9818",
    fcfClubCode: "9818",
    name: "MIMAR CANET FS B",
    shortName: "MIMAR CANET FS",
    city: "CANET DE MAR",
    venue: "PAVELLÓ MPAL. DE CANET DE MAR",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000655580_escudo-4302.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "16150",
    fcfClubCode: "16150",
    name: "CFS PREMIÀ DE DALT A",
    shortName: "CFS PREMIÀ DE DALT",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000000248_cfs_premiadedalt_escudo_SIN_FONDO.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15531",
    fcfClubCode: "15531",
    name: "FUTSAL ROSARIO CENTRAL B",
    shortName: "FUTSAL ROSARIO CENTRAL",
    city: "PISTA MPAL. LA PALMERA",
    venue: "PISTA MPAL. LA PALMERA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651422_rosariocentral_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15540729",
    fcfClubCode: "15540729",
    name: "CFS ARENYS DE MUNT B",
    shortName: "CFS ARENYS DE MUNT",
    city: "NOU ARENYS DE MUNT",
    venue: "PAVELLÓ MPAL. NOU ARENYS DE MUNT",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001047000_Logo_CFSADM__1_.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "18601144",
    fcfClubCode: "18601144",
    name: "MARISTES SANT JOAN CLUB ESPORTIU A",
    shortName: "MARISTES SANT JOAN CLUB ESPORTIU",
    city: "PAVELLÓ CEM COTXERES DE BORBÓ",
    venue: "PAVELLÓ CEM COTXERES DE BORBÓ",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654183_escudo_sant_joan_JPEG.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "1140",
    fcfClubCode: "1140",
    name: "BUFALA CF A",
    shortName: "BUFALA CF",
    city: "PAVELLÓ CEM MONTIGALÀ",
    venue: "PAVELLÓ CEM MONTIGALÀ",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000894175_bufalacf_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "1084",
    fcfClubCode: "1084",
    name: "FUTSAL MONTAÑESA CF A",
    shortName: "FUTSAL MONTAÑESA CF",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000584781_montanesa_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "9811",
    fcfClubCode: "9811",
    name: "CFS LA UNION C",
    shortName: "CFS LA UNION",
    city: "NOU",
    venue: "PAVELLÓ MPAL. NOU",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188107_9811_LA_UNION_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "49380238",
    fcfClubCode: "49380238",
    name: "RACING LLAVANERES CFS A",
    shortName: "RACING LLAVANERES CFS",
    city: "SANT ANDREU DE LLAVANERES",
    venue: "PAVELLÓ MPAL. DE SANT ANDREU DE LLAVANERES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971691_1696799239858.png",
    disciplines: ["19308236"]
  },
  {
    id: "15292",
    fcfClubCode: "15292",
    name: "SANT JOAN DE VILASSAR FS C",
    shortName: "SANT JOAN DE VILASSAR FS",
    city: "PACO MARTIN (1) (1)",
    venue: "PAVELLÓ MPAL. PACO MARTIN (1) (1)",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001229747_SANTJVILA.png",
    disciplines: ["19308236"]
  },
  {
    id: "15331",
    fcfClubCode: "15331",
    name: "CET10 B",
    shortName: "CET10",
    city: "PAVELLÓ CEM BAC DE RODA",
    venue: "PAVELLÓ CEM BAC DE RODA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000155433_logo_cet_10.jpg",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "43945912",
    fcfClubCode: "43945912",
    name: "FUTSAL MASNOU CE A",
    shortName: "FUTSAL MASNOU CE",
    city: "PAVELLÓ CEM EL MASNOU (Annex) Annex",
    venue: "PAVELLÓ CEM EL MASNOU (Annex) Annex",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000878607_masnoufutsal_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "9835",
    fcfClubCode: "9835",
    name: "LAINCO ESPORTIU RUBI FS A",
    shortName: "LAINCO ESPORTIU RUBI FS",
    city: "NOU",
    venue: "PAVELLÓ MPAL. NOU",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651116_escudo_para_federacion.JPG",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "9801",
    fcfClubCode: "9801",
    name: "CATGAS ENERGIA A",
    shortName: "CATGAS ENERGIA",
    city: "NOU",
    venue: "PAVELLÓ MPAL. NOU",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001107680_24.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15244",
    fcfClubCode: "15244",
    name: "VALL DE TENES CF SALA A",
    shortName: "VALL DE TENES CF SALA",
    city: "LLIÇA D'AMUNT",
    venue: "PAVELLÓ MPAL. LLIÇA D'AMUNT",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000684889_fsvalldetenes_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "9836",
    fcfClubCode: "9836",
    name: "SANT JUST FS - BCN NEW LOGISTICS A",
    shortName: "SANT JUST FS - BCN NEW LOGISTICS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000002716_nuevo escudo2.png",
    disciplines: ["19308236"]
  },
  {
    id: "15577",
    fcfClubCode: "15577",
    name: "OSTEOPRAT IRVE FUTSAL VICENTI A",
    shortName: "OSTEOPRAT IRVE FUTSAL VICENTI",
    city: "PAVELLÓ ZEM DE SANT VICENÇ CASTELLET",
    venue: "PAVELLÓ ZEM DE SANT VICENÇ CASTELLET",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816148_castellet_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "46996635",
    fcfClubCode: "46996635",
    name: "CONOS ABRERA FUTSAL CLUB  A",
    shortName: "CONOS ABRERA FUTSAL CLUB",
    city: "ABRERA",
    venue: "PAVELLÓ MPAL. D´ABRERA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000949755_15816_Club_Conos_Abrera_Futsal_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "31528973",
    fcfClubCode: "31528973",
    name: "GAVÀ LR TEAM FS MÁSTER A",
    shortName: "GAVÀ LR TEAM FS MÁSTER",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001277224_lopez.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "9857",
    fcfClubCode: "9857",
    name: "MONTCADA FS A",
    shortName: "MONTCADA FS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000861974_montcadafs_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "19610589",
    fcfClubCode: "19610589",
    name: "SANT JOAN DESPI CFS AUTENTIK'S  A",
    shortName: "SANT JOAN DESPI CFS AUTENTIK'S",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661624_stjoandespicfs_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15400",
    fcfClubCode: "15400",
    name: "VALLIRANA AE A",
    shortName: "VALLIRANA AE",
    city: "VALLIRANA",
    venue: "PAVELLÓ MPAL. DE VALLIRANA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000095698_ESCUT_VALLIRANA.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15378",
    fcfClubCode: "15378",
    name: "AECS LEGENDS A",
    shortName: "AECS LEGENDS",
    city: "SANFELIU",
    venue: "PAVELLÓ MPAL. SANFELIU",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000035089_ESCUDO_AECS_grande.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "28484186",
    fcfClubCode: "28484186",
    name: "ALHEÑA CLUB ESP. A",
    shortName: "ALHEÑA CLUB ESP.",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661366_alhena_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "15176",
    fcfClubCode: "15176",
    name: "CORNELLA CFS A",
    shortName: "CORNELLA CFS",
    city: "ESPAI ESPORTIU SANT ILDEFONS",
    venue: "PAVELLÓ MPAL. ESPAI ESPORTIU SANT ILDEFONS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000936799_15176_cornellacfs_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "43933543",
    fcfClubCode: "43933543",
    name: "SANT QUIRZE VALLES AE F. SALA  A",
    shortName: "SANT QUIRZE VALLES AE F. SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000886887_stquirzefs_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15149",
    fcfClubCode: "15149",
    name: "MONTSANT CFS A",
    shortName: "MONTSANT CFS",
    city: "PAVELLÓ CEM TURÓ DE LA PEIRA",
    venue: "PAVELLÓ CEM TURÓ DE LA PEIRA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000577613_montsant_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "18471209",
    fcfClubCode: "18471209",
    name: "FS CASTELLAR A",
    shortName: "FS CASTELLAR",
    city: "JOAQUIM BLUME",
    venue: "PAVELLÓ MPAL. JOAQUIM BLUME",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484852_CASTELLAR_FUTBOL_SALA.jpeg_copia.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "21204104",
    fcfClubCode: "21204104",
    name: "PURA BRASA AE R. PINEDA FUTBOL SALA A",
    shortName: "PURA BRASA AE R. PINEDA FUTBOL SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188136_15674_PINEDA_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "15585",
    fcfClubCode: "15585",
    name: "CEFS MANLLEU  A",
    shortName: "CEFS MANLLEU",
    city: "MANLLEU",
    venue: "PAVELLÓ MPAL. DE MANLLEU",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653585_manlleufs_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15481",
    fcfClubCode: "15481",
    name: "ARRELS AE FS A",
    shortName: "ARRELS AE FS",
    city: "PAVELLÓ CEM BON PASTOR",
    venue: "PAVELLÓ CEM BON PASTOR",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001025624_AE_FS_ARRELS__1_.png",
    disciplines: ["19308236"]
  },
  {
    id: "9817",
    fcfClubCode: "9817",
    name: "CN CALDES FS A",
    shortName: "CN CALDES FS",
    city: "BUGARAI",
    venue: "PAVELLÓ MPAL. BUGARAI",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000813059_9817_Caldes_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15040",
    fcfClubCode: "15040",
    name: "EVEREST PROSPERITAT A",
    shortName: "EVEREST PROSPERITAT",
    city: "VALLDAURA",
    venue: "PAVELLÓ MPAL. VALLDAURA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000670081_prospe9barrisfs_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "15559",
    fcfClubCode: "15559",
    name: "EFS PALAFOLLS A",
    shortName: "EFS PALAFOLLS",
    city: "EL PALAUET",
    venue: "PAVELLÓ MPAL. EL PALAUET",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000833583_sanluispalafolls_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "9828",
    fcfClubCode: "9828",
    name: "OLIMPIC FLORESTA A",
    shortName: "OLIMPIC FLORESTA",
    city: "LA FLORESTA",
    venue: "PAVELLÓ MPAL. LA FLORESTA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268546_floresta.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15074",
    fcfClubCode: "15074",
    name: "ESCOLA PIA SABADELL CE A",
    shortName: "ESCOLA PIA SABADELL CE",
    city: "PAVELLÓ ESCOLA PIA SABADELL",
    venue: "PAVELLÓ ESCOLA PIA SABADELL",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484938_ESCOLA_PIA_SABADELL,_C.E._copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "18629612",
    fcfClubCode: "18629612",
    name: "CFS CORBINS A",
    shortName: "CFS CORBINS",
    city: "CORBINS",
    venue: "PAVELLÓ MPAL. CORBINS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188275_15657_CORBINS_FS_B.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "9809",
    fcfClubCode: "9809",
    name: "C.F.S. TÀRREGA A",
    shortName: "C.F.S. TÀRREGA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001028403_LOGO_CFS_TARREGA_NOU_SENSE_FONDO.png",
    disciplines: ["19308236"]
  },
  {
    id: "16934",
    fcfClubCode: "16934",
    name: "ALCOLETGE CLUB FUTBOL SALA A",
    shortName: "ALCOLETGE CLUB FUTBOL SALA",
    city: "ALCOLETGE",
    venue: "PAVELLÓ MPAL. D´ALCOLETGE",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000033249_LOGO_CFSALCOLETGE.png",
    disciplines: ["19308236"]
  },
  {
    id: "26725518",
    fcfClubCode: "26725518",
    name: "COL.LEGI EPISCOPAL MARE DE DEU DE L'ACADEMIA A",
    shortName: "COL.LEGI EPISCOPAL MARE DE DEU DE L'ACADEMIA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000460652_Episcopal.png",
    disciplines: ["19308236"]
  },
  {
    id: "29262568",
    fcfClubCode: "29262568",
    name: "LLORET ESPORTIU 2012 CLUB FUTBOL SALA A",
    shortName: "LLORET ESPORTIU 2012 CLUB FUTBOL SALA",
    city: "EL MOLI (Pista 2) (2)",
    venue: "PAVELLÓ MPAL. EL MOLI (Pista 2) (2)",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "29262033",
    fcfClubCode: "29262033",
    name: "SANTA SUSANNA FUTSAL CLUB A",
    shortName: "SANTA SUSANNA FUTSAL CLUB",
    city: "SANTA SUSANNA",
    venue: "PAVELLÓ MPAL. DE SANTA SUSANNA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000830132_ss_futsal_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "38641386",
    fcfClubCode: "38641386",
    name: "GUIXOLS  FUTSAL 2014, C.E. A",
    shortName: "GUIXOLS  FUTSAL 2014, C.E.",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001052442_GUIXOL.png",
    disciplines: ["19308236"]
  },
  {
    id: "42498147",
    fcfClubCode: "42498147",
    name: "TOSSA, U.AT. A",
    shortName: "TOSSA, U.AT.",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268524_tossa.png",
    disciplines: ["19308236"]
  },
  {
    id: "43978659",
    fcfClubCode: "43978659",
    name: "RAYO MAÇANET FUTSAL,C.E. A",
    shortName: "RAYO MAÇANET FUTSAL,C.E.",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000895520_macanetfutsal_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "15032",
    fcfClubCode: "15032",
    name: "BLANESPORT 83 FS B",
    shortName: "BLANESPORT 83 FS",
    city: "NOVA CIUTAT ESPORTIVA BLANES (P1 Verda) (1)",
    venue: "PAVELLÓ MPAL. NOVA CIUTAT ESPORTIVA BLANES (P1 Verda) (1)",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001069481_blaness.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "54985999",
    fcfClubCode: "54985999",
    name: "FUTSAL RIUDARENES,CLUB  A",
    shortName: "FUTSAL RIUDARENES,CLUB",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188242_16208_FUTSAL_RIUDARENES_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "15546",
    fcfClubCode: "15546",
    name: "CFS PALAU SOLITÀ I PLEGAMANS 2007 A",
    shortName: "CFS PALAU SOLITÀ I PLEGAMANS 2007",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000799374_palausolitacfs_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "16139",
    fcfClubCode: "16139",
    name: "PURA BRASA RACING PINEDA A",
    shortName: "PURA BRASA RACING PINEDA",
    city: "PAVELLÓ CEM CAN XAUBET",
    venue: "PAVELLÓ CEM CAN XAUBET",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000646614_ESCUT_RACING-1.jpg",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15095",
    fcfClubCode: "15095",
    name: "MONTSENY CECD A",
    shortName: "MONTSENY CECD",
    city: "PAVELLÓ ESCOLA CENTRE D´ESTUDIS MONTSENY",
    venue: "PAVELLÓ ESCOLA CENTRE D´ESTUDIS MONTSENY",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485473_MONTSENY,_C.E.CD_copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "15435",
    fcfClubCode: "15435",
    name: "CASP AE A",
    shortName: "CASP AE",
    city: "PAVELLÓ CEM MARÍTIM",
    venue: "PAVELLÓ CEM MARÍTIM",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000895518_jesuitescasp_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "15580",
    fcfClubCode: "15580",
    name: "ALZINA ASSOC ESP A",
    shortName: "ALZINA ASSOC ESP",
    city: "PAVELLÓ CEM CAMP DEL FERRO (Pista 3) (3)",
    venue: "PAVELLÓ CEM CAMP DEL FERRO (Pista 3) (3)",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963496_00100_0000949986_Escudo_Alzina.png",
    disciplines: ["19308236"]
  },
  {
    id: "19622507",
    fcfClubCode: "19622507",
    name: "PLAY FUTSAL A",
    shortName: "PLAY FUTSAL",
    city: "PAVELLÓ CEM MARÍTIM",
    venue: "PAVELLÓ CEM MARÍTIM",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001307832_play.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "19621811",
    fcfClubCode: "19621811",
    name: "CLUB  ESPORTIU VINCIT-PROVENÇALENC A",
    shortName: "CLUB  ESPORTIU VINCIT-PROVENÇALENC",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653367_vincit_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "40533555",
    fcfClubCode: "40533555",
    name: "SPORTING MONTMELO CFS A",
    shortName: "SPORTING MONTMELO CFS",
    city: "MONTMELÓ",
    venue: "PAVELLÓ MPAL. DE MONTMELÓ",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820659_smontmelo_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "40684304",
    fcfClubCode: "40684304",
    name: "FS UNIÓN LLAGOSTENSE A",
    shortName: "FS UNIÓN LLAGOSTENSE",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000817459_llagostense_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15495",
    fcfClubCode: "15495",
    name: "ORRIUS FUTBOL SALA A",
    shortName: "ORRIUS FUTBOL SALA",
    city: "PISTA COBERTA MPAL. MARIA BOSCA",
    venue: "PISTA COBERTA MPAL. MARIA BOSCA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190031_15495_Orrius_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "1473",
    fcfClubCode: "1473",
    name: "ATLÈTIC SANT CEBRIÀ FS A",
    shortName: "ATLÈTIC SANT CEBRIÀ FS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001176363_1473_Sant_Cebri_.png",
    disciplines: ["19308236"]
  },
  {
    id: "19620967",
    fcfClubCode: "19620967",
    name: "F.S. ATH CLUB TORDERA B",
    shortName: "F.S. ATH CLUB TORDERA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000576102_tordera-parc-200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "15361",
    fcfClubCode: "15361",
    name: "REFORMAS CADALI DOSRIUS FS A",
    shortName: "REFORMAS CADALI DOSRIUS FS",
    city: "DOSRIUS",
    venue: "PAVELLÓ MPAL. DE DOSRIUS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190047_15361_Dosrius_E.png",
    disciplines: ["19308236"]
  },
  {
    id: "31526516",
    fcfClubCode: "31526516",
    name: "SANTVICENTÍ CLUB FUTBOL SALA A",
    shortName: "SANTVICENTÍ CLUB FUTBOL SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574715_fssantvicenti_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "15407",
    fcfClubCode: "15407",
    name: "VILAMAJOR CFS  A",
    shortName: "VILAMAJOR CFS",
    city: "JOAN SAPÉ",
    venue: "PAVELLÓ MPAL. JOAN SAPÉ",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188148_15407_VILAMAJOR_B.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15514",
    fcfClubCode: "15514",
    name: "DESETEX CEFS CIUTAT DE GRANOLLERS B",
    shortName: "DESETEX CEFS CIUTAT DE GRANOLLERS",
    city: "CAN BASSA",
    venue: "PAVELLÓ MPAL. CAN BASSA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188150_15514_FS_CIUTAT_GRANOLLERS_C.png",
    disciplines: ["19308236"]
  },
  {
    id: "38076309",
    fcfClubCode: "38076309",
    name: "AE FUTSAL TIANA B",
    shortName: "AE FUTSAL TIANA",
    city: "TIANA",
    venue: "PAVELLÓ MPAL. DE TIANA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188053_15765_5_TIANA_AE_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "7125",
    fcfClubCode: "7125",
    name: "CARDEDEU FS B",
    shortName: "CARDEDEU FS",
    city: "CARDEDEU",
    venue: "PAVELLÓ MPAL. DE CARDEDEU",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000958720_7125_CardedeuFS_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "54314064",
    fcfClubCode: "54314064",
    name: "MONTORNES FUTBOL SALA AE B",
    shortName: "MONTORNES FUTBOL SALA AE",
    city: "PAVELLÓ ZEM LES VERNEDES",
    venue: "PAVELLÓ ZEM LES VERNEDES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188170_19196_MONTORNES_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "54294479",
    fcfClubCode: "54294479",
    name: "BALNEARI A CALDETES 1818 AECMUNTANYÀ A",
    shortName: "BALNEARI A CALDETES 1818 AECMUNTANYÀ",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188161_16194_CAL_MUNTANYA_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "58234696",
    fcfClubCode: "58234696",
    name: "MAGIC PREMIA CF SALA  A",
    shortName: "MAGIC PREMIA CF SALA",
    city: "PREMIÀ DE MAR",
    venue: "PAVELLÓ MPAL. DE PREMIÀ DE MAR",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001310892_prem.png",
    disciplines: ["19308236"]
  },
  {
    id: "40657775",
    fcfClubCode: "40657775",
    name: "FS SANT CELONI - LLINARS   B",
    shortName: "FS SANT CELONI - LLINARS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000906979_ESCUDO_LLINARS__1_.png",
    disciplines: ["19308236"]
  },
  {
    id: "9855",
    fcfClubCode: "9855",
    name: "GRUPS ARRAHONA-NOU ESCORIAL FS A",
    shortName: "GRUPS ARRAHONA-NOU ESCORIAL FS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001229748_ARRAHONA.jpg",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "16432",
    fcfClubCode: "16432",
    name: "EFS SANT JULIÀ DE RAMIS  A",
    shortName: "EFS SANT JULIÀ DE RAMIS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png",
    disciplines: ["19308236"]
  },
  {
    id: "15168",
    fcfClubCode: "15168",
    name: "PARETS FS A",
    shortName: "PARETS FS",
    city: "JOAQUIM RODRÍGUEZ OLIVER (Rodó) (1)",
    venue: "PAVELLÓ MPAL. JOAQUIM RODRÍGUEZ OLIVER (Rodó) (1)",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756520_paretsfs_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15211",
    fcfClubCode: "15211",
    name: "SPORT SALA STA. PERPETUA-MÁSKDEPORTES A",
    shortName: "SPORT SALA STA. PERPETUA-MÁSKDEPORTES",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001239327_SALAPERPET.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "15606",
    fcfClubCode: "15606",
    name: "CFS CASTELLTERÇOL  A",
    shortName: "CFS CASTELLTERÇOL",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188142_15606_CASTELLTER_OL_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "6283",
    fcfClubCode: "6283",
    name: "CERDANYOLA VALLES FC A",
    shortName: "CERDANYOLA VALLES FC",
    city: "PAVELLÓ PEM GUIERA",
    venue: "PAVELLÓ PEM GUIERA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000741456_cerdanyolafc_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "46984308",
    fcfClubCode: "46984308",
    name: "INTER ESPORTIU MALGRAT-SILS CFS A",
    shortName: "INTER ESPORTIU MALGRAT-SILS CFS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001001266_1._Escudo_oficial_sin_fondo.png",
    disciplines: ["19308236"]
  },
  {
    id: "18481895",
    fcfClubCode: "18481895",
    name: "ILLES BALEARS PALMA FUTSAL",
    shortName: "ILLES BALEARS PALMA FUTSAL",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489305_PALMA_FUTSAL_copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "18481897",
    fcfClubCode: "18481897",
    name: "JAEN PARAISO INTERIOR FS",
    shortName: "JAEN PARAISO INTERIOR FS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489263_JAEN_PARAISO_INTERIOR_FS_copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "18481894",
    fcfClubCode: "18481894",
    name: "ELPOZO MURCIA COSTA CALIDA",
    shortName: "ELPOZO MURCIA COSTA CALIDA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489121_ELPOZO_CIUDAD_DE_MURCIA_copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "18481917",
    fcfClubCode: "18481917",
    name: "O PARRULO FERROL FS",
    shortName: "O PARRULO FERROL FS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489300_O_PARRULO_FERROL_copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "18477456",
    fcfClubCode: "18477456",
    name: "SERVIGROUP PEÑISCOLA",
    shortName: "SERVIGROUP PEÑISCOLA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489307_PEnISCOLA_REHALBMEDIC_copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "28741913",
    fcfClubCode: "28741913",
    name: "QUESOS EL HIDALGO MANZANARES FS",
    shortName: "QUESOS EL HIDALGO MANZANARES FS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489287_MANZANARES_FS_copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "58715533",
    fcfClubCode: "58715533",
    name: "INTER JP FINANCIAL",
    shortName: "INTER JP FINANCIAL",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001242137_Escudo_INTER_JP_FINANCIAL.png",
    disciplines: ["19308236"]
  },
  {
    id: "58712957",
    fcfClubCode: "58712957",
    name: "SUR SEEDS EL EJIDO FS",
    shortName: "SUR SEEDS EL EJIDO FS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001242129_Escudo_SUR_SEEDS_EL_EJIDO_FS.png",
    disciplines: ["19308236"]
  },
  {
    id: "28742101",
    fcfClubCode: "28742101",
    name: "NOIA PORTUS APOSTOLI",
    shortName: "NOIA PORTUS APOSTOLI",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489298_NOIA_PORTUS_APOSTOLI_FS.jpeg_copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "18481914",
    fcfClubCode: "18481914",
    name: "JIMBEE CARTAGENA COSTA CALIDA",
    shortName: "JIMBEE CARTAGENA COSTA CALIDA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489310_PLASTICOS_ROMERO_CARTAGENA_copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "19634600",
    fcfClubCode: "19634600",
    name: "VIÑA ALBALI  VALDEPEÑAS",
    shortName: "VIÑA ALBALI  VALDEPEÑAS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489244_FS_VALDEPEnAS_copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "28741953",
    fcfClubCode: "28741953",
    name: "CORDOBA PATRIMONIO DE LA HUMANIDAD",
    shortName: "CORDOBA PATRIMONIO DE LA HUMANIDAD",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489262_ITEA_CORDOBA_CF_FUTSAL_copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "58712886",
    fcfClubCode: "58712886",
    name: "WANAPIX",
    shortName: "WANAPIX",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001242121_Escudo_WANAPIX",
    disciplines: ["19308236"]
  },
  {
    id: "18481906",
    fcfClubCode: "18481906",
    name: "CA OSASUNA MAGNA",
    shortName: "CA OSASUNA MAGNA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000488971_C.A_OSASUNA_MAGNA_copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "6999",
    fcfClubCode: "6999",
    name: "ENFAF CONSTRUCCIONS MODERNES ANDORRA A",
    shortName: "ENFAF CONSTRUCCIONS MODERNES ANDORRA",
    city: "PAVELLÓ CE FRANCESC VILA",
    venue: "PAVELLÓ CE FRANCESC VILA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000436883_enfaf.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "7810",
    fcfClubCode: "7810",
    name: "F.S CASTELLDEFELS XBUYER  A",
    shortName: "F.S CASTELLDEFELS XBUYER",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "7001539",
    fcfClubCode: "7001539",
    name: "MARCAROPA EIXAMPLE A",
    shortName: "MARCAROPA EIXAMPLE",
    city: "PAVELLÓ COL·LEGI REIAL MONESTIR SANTA ISABEL",
    venue: "PAVELLÓ COL·LEGI REIAL MONESTIR SANTA ISABEL",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756515_cfseixample_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "31491735",
    fcfClubCode: "31491735",
    name: "FUTSAL VILOMARA A",
    shortName: "FUTSAL VILOMARA",
    city: "PAU RIBAS",
    venue: "PAVELLÓ MPAL. PAU RIBAS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188133_15719_VILOMARA_B.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15083",
    fcfClubCode: "15083",
    name: "FREDERIC MISTRAL FS A",
    shortName: "FREDERIC MISTRAL FS",
    city: "PAVELLÓ COL·LEGI PADRE DAMIÁN SAGRATS CORS",
    venue: "PAVELLÓ COL·LEGI PADRE DAMIÁN SAGRATS CORS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651400_fmistral_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "16061",
    fcfClubCode: "16061",
    name: "SALOU CFS A",
    shortName: "SALOU CFS",
    city: "SALOU-PONENT",
    venue: "PAVELLÓ MPAL. SALOU-PONENT",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000044798_ESCUDO_CSFS_trazado.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "18486151",
    fcfClubCode: "18486151",
    name: "FUTSAL ATHLETIC VILATORRADA A",
    shortName: "FUTSAL ATHLETIC VILATORRADA",
    city: "SÚRIA",
    venue: "PAVELLÓ MPAL. DE SÚRIA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000652108_ESCUDO_TOP.jpg",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15408",
    fcfClubCode: "15408",
    name: "FS SANT SADURNI INTECPRO A",
    shortName: "FS SANT SADURNI INTECPRO",
    city: "PAVELLÓ ZEM DE SANT SADURNÍ D´ANOIA",
    venue: "PAVELLÓ ZEM DE SANT SADURNÍ D´ANOIA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921830_15408_San_Sadurni_FS_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "16107",
    fcfClubCode: "16107",
    name: "TECNOVIT ALFORJA FS A",
    shortName: "TECNOVIT ALFORJA FS",
    city: "ALFORJA",
    venue: "PAVELLÓ MPAL. D´ALFORJA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000010528_logo1.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15351",
    fcfClubCode: "15351",
    name: "MESTRANS FS MONTBUI A",
    shortName: "MESTRANS FS MONTBUI",
    city: "PAVELLÓ CLUB MONT-AQUA",
    venue: "PAVELLÓ CLUB MONT-AQUA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000264652_73630_166514223374053_1351038_n.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "31523707",
    fcfClubCode: "31523707",
    name: "CE REVODUR BARRI RIERA A",
    shortName: "CE REVODUR BARRI RIERA",
    city: "RIERA",
    venue: "PAVELLÓ MPAL. RIERA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000591830_riera_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "40858236",
    fcfClubCode: "40858236",
    name: "ATLETIC LA SEU D'URGELL CLUB A",
    shortName: "ATLETIC LA SEU D'URGELL CLUB",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820664_ac_laseu_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15076",
    fcfClubCode: "15076",
    name: "ESPARREGUERA CFS A",
    shortName: "ESPARREGUERA CFS",
    city: "EL CASTELL",
    venue: "PAVELLÓ MPAL. EL CASTELL",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000000133_escut_nou.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "16842",
    fcfClubCode: "16842",
    name: "CEREZO FUTSAL LLEIDA  A",
    shortName: "CEREZO FUTSAL LLEIDA",
    city: "PAVELLÓ CLUB SÍCORIS MARTIN CANO",
    venue: "PAVELLÓ CLUB SÍCORIS MARTIN CANO",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000703201_lleidafutsal_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "15024",
    fcfClubCode: "15024",
    name: "BARRI CAN CALET CFS A",
    shortName: "BARRI CAN CALET CFS",
    city: "I DE SANT FOST DE CAMPSENTELLES",
    venue: "PAVELLÓ MPAL. I DE SANT FOST DE CAMPSENTELLES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001228088_calet.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "15538",
    fcfClubCode: "15538",
    name: "INTER SENTMENAT CLUB ESP. A",
    shortName: "INTER SENTMENAT CLUB ESP.",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001021756_Escut_Inter_Sentmenat.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15325",
    fcfClubCode: "15325",
    name: "UNIO FS MOLLET A",
    shortName: "UNIO FS MOLLET",
    city: "PAVELLÓ CEM CA N´ARIMON",
    venue: "PAVELLÓ CEM CA N´ARIMON",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000885217_uniofsmollet_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15178",
    fcfClubCode: "15178",
    name: "POLINYA FS A",
    shortName: "POLINYA FS",
    city: "PISTA CEM DE POLINYÀ",
    venue: "PISTA CEM DE POLINYÀ",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188118_15178_POLINYA_C.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "18486145",
    fcfClubCode: "18486145",
    name: "VIC CLUB FUTBOL SALA  A",
    shortName: "VIC CLUB FUTBOL SALA",
    city: "AUSONETA",
    venue: "PAVELLÓ MPAL. AUSONETA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001317976_vicsal.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "25631276",
    fcfClubCode: "25631276",
    name: "DR'S MATADEPERA CLUB FUTBOL SALA A",
    shortName: "DR'S MATADEPERA CLUB FUTBOL SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000292422_escut_blanc.png",
    disciplines: ["19308236"]
  },
  {
    id: "37980759",
    fcfClubCode: "37980759",
    name: "FÉNIX FUTBOL SALA A",
    shortName: "FÉNIX FUTBOL SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001117656_escudo__1_.png",
    disciplines: ["19308236"]
  },
  {
    id: "34791670",
    fcfClubCode: "34791670",
    name: "EGARA FUTSAL  A",
    shortName: "EGARA FUTSAL",
    city: "SANT LLORENÇ",
    venue: "PAVELLÓ MPAL. SANT LLORENÇ",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661326_egarafs_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "49532366",
    fcfClubCode: "49532366",
    name: "FUTSAL CENTELLES AE A",
    shortName: "FUTSAL CENTELLES AE",
    city: "CENTELLES",
    venue: "PAVELLÓ MPAL. DE CENTELLES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190067_16164_FS_Centelles_A.png",
    disciplines: ["19308236"]
  },
  {
    id: "5084",
    fcfClubCode: "5084",
    name: "VILADRAU FC A",
    shortName: "VILADRAU FC",
    city: "VILADRAU",
    venue: "PAVELLÓ MPAL. DE VILADRAU",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000281194_escut.png",
    disciplines: ["19308236"]
  },
  {
    id: "54885273",
    fcfClubCode: "54885273",
    name: "PENYA VERDAGUER ASSOC. ESP.  A",
    shortName: "PENYA VERDAGUER ASSOC. ESP.",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188176_16204_PENYA_VERDAGUER_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "51333098",
    fcfClubCode: "51333098",
    name: "ILLES BALEARS PALMA FUTSAL  'B'",
    shortName: "ILLES BALEARS PALMA FUTSAL  'B'",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001121275_30.png",
    disciplines: ["19308236"]
  },
  {
    id: "9812",
    fcfClubCode: "9812",
    name: "L'HOSPITALET BELLSPORT A",
    shortName: "L'HOSPITALET BELLSPORT",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001228086_bellesport.png",
    disciplines: ["19308236"]
  },
  {
    id: "16142",
    fcfClubCode: "16142",
    name: "COL. SANTO ANGEL/CCR-BAIXSUD DE CASTELLDEFELS A",
    shortName: "COL. SANTO ANGEL/CCR-BAIXSUD DE CASTELLDEFELS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001382870_CCRBAIXSUD.jpg",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "59520079",
    fcfClubCode: "59520079",
    name: "CD SPORTING LA NUCIA",
    shortName: "CD SPORTING LA NUCIA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001296249_La_Nuc_a.png",
    disciplines: ["19308236"]
  },
  {
    id: "9837",
    fcfClubCode: "9837",
    name: "COVISA MANRESA FS A",
    shortName: "COVISA MANRESA FS",
    city: "EL PUJOLET",
    venue: "PAVELLÓ MPAL. EL PUJOLET",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000648791_manresafs_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "51333232",
    fcfClubCode: "51333232",
    name: "NUNSYS EL PILAR ''A''",
    shortName: "NUNSYS EL PILAR ''A''",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001121271_bl1662020285219.png",
    disciplines: ["19308236"]
  },
  {
    id: "55179665",
    fcfClubCode: "55179665",
    name: "CFS FUTSAL IBI - JUYPAL HOGAR  'A'",
    shortName: "CFS FUTSAL IBI - JUYPAL HOGAR  'A'",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001121268_499957578_1274798591315637_6407724465213598434_n.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "59519683",
    fcfClubCode: "59519683",
    name: "AE LLEVANT DE MANACOR FUTSAL",
    shortName: "AE LLEVANT DE MANACOR FUTSAL",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000831213_manacorfs_100.png",
    disciplines: ["19308236"]
  },
  {
    id: "9823",
    fcfClubCode: "9823",
    name: "NATACIO SABADELL A",
    shortName: "NATACIO SABADELL",
    city: "NORD",
    venue: "PAVELLÓ MPAL. NORD",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651448_nataciosabadell_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "15503",
    fcfClubCode: "15503",
    name: "LES CORTS ESPORTIU FUTSAL A",
    shortName: "LES CORTS ESPORTIU FUTSAL",
    city: "L´ILLA  Sala 1",
    venue: "PAVELLÓ MPAL. DE L´ILLA  Sala 1",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921827_15503_Les_Corts_Esp_Futsal_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "40568887",
    fcfClubCode: "40568887",
    name: "FS PICASSENT",
    shortName: "FS PICASSENT",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816196_descargar__1_.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "40568871",
    fcfClubCode: "40568871",
    name: "YE FAKY FS 'A'",
    shortName: "YE FAKY FS 'A'",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816192_CD_CONTESTANO_YE_FAKY.png",
    disciplines: ["19308236"]
  },
  {
    id: "9842",
    fcfClubCode: "9842",
    name: "RIPOLLET FS A",
    shortName: "RIPOLLET FS",
    city: "JOAN CREUS",
    venue: "PAVELLÓ MPAL. JOAN CREUS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188110_9842_RIPOLLET_C.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "19715242",
    fcfClubCode: "19715242",
    name: "CAL SARGAIRE ALMACELLES  A",
    shortName: "CAL SARGAIRE ALMACELLES",
    city: "ALMACELLES",
    venue: "PAVELLÓ MPAL. D´ALMACELLES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000791499_almacellescfs_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "7000663",
    fcfClubCode: "7000663",
    name: "CFS AUTOESCOLA URGELL LINYOLA A",
    shortName: "CFS AUTOESCOLA URGELL LINYOLA",
    city: "EL PALAU D´ANGLESOLA",
    venue: "PAVELLÓ MPAL. D´EL PALAU D´ANGLESOLA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "21975906",
    fcfClubCode: "21975906",
    name: "NOPALE ENERGIA CFS PARDINYES A",
    shortName: "NOPALE ENERGIA CFS PARDINYES",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001025829_futbol_sala_pardinyes_sense_fx_rast.png",
    disciplines: ["19308236"]
  },
  {
    id: "40556470",
    fcfClubCode: "40556470",
    name: "PALAU D'ANGLESOLA  FUTBOL SALA  A",
    shortName: "PALAU D'ANGLESOLA  FUTBOL SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820683_fs_anglesola_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "33890179",
    fcfClubCode: "33890179",
    name: "ANGLESOLA C.F. SALA  A",
    shortName: "ANGLESOLA C.F. SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000956144_15741_ANGLESOLACF_SALA_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "47013467",
    fcfClubCode: "47013467",
    name: "FUTSAL BINÉFAR LITERA MEAT A",
    shortName: "FUTSAL BINÉFAR LITERA MEAT",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000949753_15820_Associacion_DEportiva_Verdinegra_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "26395679",
    fcfClubCode: "26395679",
    name: "QUART CLUB FUTBOL SALA A",
    shortName: "QUART CLUB FUTBOL SALA",
    city: "QUART",
    venue: "PAVELLÓ MPAL. DE QUART",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000808749_fsquart_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "32109416",
    fcfClubCode: "32109416",
    name: "JOVENT DE MOLLET CLUB FUTBOL SALA A",
    shortName: "JOVENT DE MOLLET CLUB FUTBOL SALA",
    city: "SANT JOAN DE MOLLET",
    venue: "PAVELLÓ MPAL. DE SANT JOAN DE MOLLET",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000753530_joventmollet_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "44233836",
    fcfClubCode: "44233836",
    name: "BEGUR, CLUB ESPORTIU FUTBOL SALA  A",
    shortName: "BEGUR, CLUB ESPORTIU FUTBOL SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000895532_cefsbegur_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "45277051",
    fcfClubCode: "45277051",
    name: "FUTSAL MONTGRÍ, C.F. A",
    shortName: "FUTSAL MONTGRÍ, C.F.",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000892044_futsalmontgri_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "51538463",
    fcfClubCode: "51538463",
    name: "CADAQUES, CLUB FUTBOL SALA  A",
    shortName: "CADAQUES, CLUB FUTBOL SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001031498_16186_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "54310478",
    fcfClubCode: "54310478",
    name: "ROSES FUTSAL  A",
    shortName: "ROSES FUTSAL",
    city: "ROSES",
    venue: "PAVELLÓ MPAL. DE ROSES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001111943_roses.png",
    disciplines: ["19308236"]
  },
  {
    id: "59767508",
    fcfClubCode: "59767508",
    name: "ESCOLA F SALA CASSÀ DE LA SELVA  A",
    shortName: "ESCOLA F SALA CASSÀ DE LA SELVA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001312709_cassa.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "15342",
    fcfClubCode: "15342",
    name: "CFS CERDANYOLA 2006 A",
    shortName: "CFS CERDANYOLA 2006",
    city: "PISTA CEM CAN XARAU",
    venue: "PISTA CEM CAN XARAU",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000012194_ESCUDO1jpg.png",
    disciplines: ["19308236"]
  },
  {
    id: "15340",
    fcfClubCode: "15340",
    name: "AE XARXA HORTA A",
    shortName: "AE XARXA HORTA",
    city: "PAVELLÓ CLUB SAGRADA FAMÍLIA HORTA",
    venue: "PAVELLÓ CLUB SAGRADA FAMÍLIA HORTA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654604_xarxa_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "9804",
    fcfClubCode: "9804",
    name: "SANT CUGAT FS A",
    shortName: "SANT CUGAT FS",
    city: "PAVELLÓ ZEM LA GUINARDERA (Central)",
    venue: "PAVELLÓ ZEM LA GUINARDERA (Central)",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000977127_Escut_Sant_cugat_45_anys_2023_Negre.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "18486113",
    fcfClubCode: "18486113",
    name: "RMSI SPORTS-TREMEDAL FS A",
    shortName: "RMSI SPORTS-TREMEDAL FS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000192369_escut_tremedal.png",
    disciplines: ["19308236"]
  },
  {
    id: "15307",
    fcfClubCode: "15307",
    name: "JAKO - AEE INS MONTSERRAT A",
    shortName: "JAKO - AEE INS MONTSERRAT",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000380784_Escut_AEEINSM1.jpg",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15265",
    fcfClubCode: "15265",
    name: "CE DMS  A",
    shortName: "CE DMS",
    city: "PAVELLÓ COL·LEGI JESÚS I MARIA SANT GERVASI",
    venue: "PAVELLÓ COL·LEGI JESÚS I MARIA SANT GERVASI",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000002377_dms.png",
    disciplines: ["19308236"]
  },
  {
    id: "2803",
    fcfClubCode: "2803",
    name: "THAU CE A",
    shortName: "THAU CE",
    city: "PAVELLÓ ESCOLA THAU BARCELONA",
    venue: "PAVELLÓ ESCOLA THAU BARCELONA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001113640_THAU_BARCELONA_REDUCCIONS__1_.png",
    disciplines: ["19308236"]
  },
  {
    id: "28619127",
    fcfClubCode: "28619127",
    name: "PHYSEO CLINIC FUTSAL TERRASSA LES SAVEURS A",
    shortName: "PHYSEO CLINIC FUTSAL TERRASSA LES SAVEURS",
    city: "LA MAURINA",
    venue: "PAVELLÓ MPAL. LA MAURINA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000581198_terrassa_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15551",
    fcfClubCode: "15551",
    name: "GRÀCIA FUTBOL SALA CLUB B",
    shortName: "GRÀCIA FUTBOL SALA CLUB",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000656023_graciafs_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "34733341",
    fcfClubCode: "34733341",
    name: "CE MARISTES RUBI A",
    shortName: "CE MARISTES RUBI",
    city: "PAVELLÓ COL·LEGI MARISTES RUBí",
    venue: "PAVELLÓ COL·LEGI MARISTES RUBí",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967676_00100_0000945801_CLB_1617_LGS_Club_Transparent.png",
    disciplines: ["19308236"]
  },
  {
    id: "40655197",
    fcfClubCode: "40655197",
    name: "SAVALL CLUB FUTBOL SALA  A",
    shortName: "SAVALL CLUB FUTBOL SALA",
    city: "PONSFERRER",
    venue: "PAVELLÓ MPAL. DE PONSFERRER",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000817458_savall_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "40524720",
    fcfClubCode: "40524720",
    name: "FUTSAL SANTS-LES CORTS CE A",
    shortName: "FUTSAL SANTS-LES CORTS CE",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000813609_15775_SLC_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "15452",
    fcfClubCode: "15452",
    name: "MOLINS 99 CFS A",
    shortName: "MOLINS 99 CFS",
    city: "LA SÍNIA",
    venue: "PAVELLÓ MPAL. LA SÍNIA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000595390_molins_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15328",
    fcfClubCode: "15328",
    name: "SD ESPANYOL A",
    shortName: "SD ESPANYOL",
    city: "PAVELLÓ COL·LEGI JESÚS I MARIA SANT GERVASI",
    venue: "PAVELLÓ COL·LEGI JESÚS I MARIA SANT GERVASI",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001113642_logo_CEJMSG.jpg",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15599",
    fcfClubCode: "15599",
    name: "BOSCOSANTS FS A",
    shortName: "BOSCOSANTS FS",
    city: "PISTA COBERTA MPAL. TRES XEMENEIES",
    venue: "PISTA COBERTA MPAL. TRES XEMENEIES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971685_bsb.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "28504496",
    fcfClubCode: "28504496",
    name: "BABIÀ FUTSAL MONISTROL A",
    shortName: "BABIÀ FUTSAL MONISTROL",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484978_FUTSAL_MONISTROL_2016_ASSOC.ESP._copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "34783607",
    fcfClubCode: "34783607",
    name: "PENYA ESPLUGUES AE A",
    shortName: "PENYA ESPLUGUES AE",
    city: "PAVELLÓ CEM LES MORERES",
    venue: "PAVELLÓ CEM LES MORERES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000662686_penyaesplugues_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "34785031",
    fcfClubCode: "34785031",
    name: "FUNDACIÓ TERRASSA FC 1906 A",
    shortName: "FUNDACIÓ TERRASSA FC 1906",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000988633_TERRASSAFCnou.png",
    disciplines: ["19308236"]
  },
  {
    id: "35229087",
    fcfClubCode: "35229087",
    name: "FS PRAT ADVANTIS A",
    shortName: "FS PRAT ADVANTIS",
    city: "PAVELLÓ CEM SAGNIER",
    venue: "PAVELLÓ CEM SAGNIER",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000663932_fsprat_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15552",
    fcfClubCode: "15552",
    name: "ACCIÓ SANT MARTI ASSOC CC A",
    shortName: "ACCIÓ SANT MARTI ASSOC CC",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000006893_ACCIO.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "15050",
    fcfClubCode: "15050",
    name: "RIBERA DIGITAL FUTSAL VICENTÍ - CASTELLBELL A",
    shortName: "RIBERA DIGITAL FUTSAL VICENTÍ - CASTELLBELL",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001028171_logo_futsal_vicenti.png",
    disciplines: ["19308236"]
  },
  {
    id: "58138804",
    fcfClubCode: "58138804",
    name: "THOTSALA FUTBOL SALA SANT ADRIA BESOS A",
    shortName: "THOTSALA FUTBOL SALA SANT ADRIA BESOS",
    city: "PAVELLÓ CEM BESÒS-TRAJANA",
    venue: "PAVELLÓ CEM BESÒS-TRAJANA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001283310_thot.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "9854",
    fcfClubCode: "9854",
    name: "SANT GERVASI FS A",
    shortName: "SANT GERVASI FS",
    city: "PISTA COBERTA ESCOLA PIA DE SARRIÀ",
    venue: "PISTA COBERTA ESCOLA PIA DE SARRIÀ",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000897885_fssantgervasi_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "34731164",
    fcfClubCode: "34731164",
    name: "CE UNIÓ 10 TERRASSA A",
    shortName: "CE UNIÓ 10 TERRASSA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651355_u10terrassa_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "40492773",
    fcfClubCode: "40492773",
    name: "EL ATICO FSC - ATTRIUM B",
    shortName: "EL ATICO FSC - ATTRIUM",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190093_15772_El_ATico_B.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "2993",
    fcfClubCode: "2993",
    name: "SAFA ANOSDA SABADELL CFS B",
    shortName: "SAFA ANOSDA SABADELL CFS",
    city: "PAVELLÓ COL·LEGI SAGRADA FAMÍLIA",
    venue: "PAVELLÓ COL·LEGI SAGRADA FAMÍLIA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001058281_00100_0001058119_safa.png",
    disciplines: ["19308236"]
  },
  {
    id: "7835",
    fcfClubCode: "7835",
    name: "SABADELL FEMENI FS A",
    shortName: "SABADELL FEMENI FS",
    city: "PISTA COBERTA MPAL. D'ATLETISME DE CATALUNYA",
    venue: "PISTA COBERTA MPAL. D'ATLETISME DE CATALUNYA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000773375_sabadellfemfs_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "44738672",
    fcfClubCode: "44738672",
    name: "AE CAN LLONG A",
    shortName: "AE CAN LLONG",
    city: "SABADELL",
    venue: "PAVELLÓ MPAL. DE SABADELL",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000895533_aecampllong_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "43930640",
    fcfClubCode: "43930640",
    name: "FRACTALS FS  A",
    shortName: "FRACTALS FS",
    city: "OEST",
    venue: "PAVELLÓ MPAL. OEST",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000872426_fractalsfs_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "6120",
    fcfClubCode: "6120",
    name: "FRANCISCANS SABADELL CE A",
    shortName: "FRANCISCANS SABADELL CE",
    city: "SABADELL",
    venue: "PAVELLÓ MPAL. DE SABADELL",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000696622_franciscanssbd_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "16912",
    fcfClubCode: "16912",
    name: "SUMSERTECH ALMACELLES A",
    shortName: "SUMSERTECH ALMACELLES",
    city: "ALMACELLES",
    venue: "PAVELLÓ MPAL. D´ALMACELLES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963466_16912_Almancelles_FS_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "15287",
    fcfClubCode: "15287",
    name: "QUATRE CAMINS FS A",
    shortName: "QUATRE CAMINS FS",
    city: "PISTA CENTRE PENITENCIARI QUATRE CAMINS",
    venue: "PISTA CENTRE PENITENCIARI QUATRE CAMINS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213551_Subjecte.png",
    disciplines: ["19308236"]
  },
  {
    id: "15592",
    fcfClubCode: "15592",
    name: "PENYA BLAUGRANA MONTMELO A",
    shortName: "PENYA BLAUGRANA MONTMELO",
    city: "MONTMELÓ",
    venue: "PAVELLÓ MPAL. DE MONTMELÓ",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000058589_escudo.png",
    disciplines: ["19308236"]
  },
  {
    id: "53304030",
    fcfClubCode: "53304030",
    name: "FC SANTA EULALIA A",
    shortName: "FC SANTA EULALIA",
    city: "SANTA EULÀLIA DE RONÇANA",
    venue: "PAVELLÓ MPAL. DE SANTA EULÀLIA DE RONÇANA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188153_16190_RAYOD.png",
    disciplines: ["19308236"]
  },
  {
    id: "6261",
    fcfClubCode: "6261",
    name: "RIUDEPERES CF AT A",
    shortName: "RIUDEPERES CF AT",
    city: "EL TORRENTAL",
    venue: "PAVELLÓ MPAL. EL TORRENTAL",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000012252_Escut Riudeperes.png",
    disciplines: ["19308236"]
  },
  {
    id: "1630",
    fcfClubCode: "1630",
    name: "CALLDETENES CF A",
    shortName: "CALLDETENES CF",
    city: "EL TORRENTAL",
    venue: "PAVELLÓ MPAL. EL TORRENTAL",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654683_calldetenes_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "28860298",
    fcfClubCode: "28860298",
    name: "LLIÇA DE VALL CLUB FUTBOL SALA A",
    shortName: "LLIÇA DE VALL CLUB FUTBOL SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001240266_escudo2027.png",
    disciplines: ["19308236"]
  },
  {
    id: "43930806",
    fcfClubCode: "43930806",
    name: "SANT FELIU DE CODINES CFS B",
    shortName: "SANT FELIU DE CODINES CFS",
    city: "LLUÍS VALLCORBA",
    venue: "PAVELLÓ MPAL. LLUÍS VALLCORBA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967661_sfcfs.png",
    disciplines: ["19308236"]
  },
  {
    id: "58136730",
    fcfClubCode: "58136730",
    name: "PENYA BLAUGRANA DE FOLGUEROLES ASSOCIACIO A",
    shortName: "PENYA BLAUGRANA DE FOLGUEROLES ASSOCIACIO",
    city: "FOLGUEROLES",
    venue: "PAVELLÓ MPAL. DE FOLGUEROLES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001227197_folgueroles.png",
    disciplines: ["19308236"]
  },
  {
    id: "15498",
    fcfClubCode: "15498",
    name: "LA GARRIGA CLUB FUTBOL SALA B",
    shortName: "LA GARRIGA CLUB FUTBOL SALA",
    city: "CAN ILLA",
    venue: "PAVELLÓ MPAL. DE CAN ILLA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001160285_LOGO1.png",
    disciplines: ["19308236"]
  },
  {
    id: "15174",
    fcfClubCode: "15174",
    name: "PLA DE LLOBREGAT AJ A",
    shortName: "PLA DE LLOBREGAT AJ",
    city: "GORNAL",
    venue: "PAVELLÓ MPAL. GORNAL",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001141601_ESCUDO_PLA_JAVI.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15425",
    fcfClubCode: "15425",
    name: "FLEXICEL CFS SANT BOI  A",
    shortName: "FLEXICEL CFS SANT BOI",
    city: "LA PARELLADA SANT BOI",
    venue: "PAVELLÓ MPAL. LA PARELLADA SANT BOI",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000740549_cfssantboi_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "16130",
    fcfClubCode: "16130",
    name: "MAGIC SANTS FUTSAL A",
    shortName: "MAGIC SANTS FUTSAL",
    city: "ESPANYA INDUSTRIAL",
    venue: "PAVELLÓ MPAL. ESPANYA INDUSTRIAL",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000608901_magic_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15446",
    fcfClubCode: "15446",
    name: "PIERA FS A",
    shortName: "PIERA FS",
    city: "EL PRAT",
    venue: "PAVELLÓ MPAL. EL PRAT",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485547_PIERA,_F.S._copia.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15607",
    fcfClubCode: "15607",
    name: "BAR CAFETERÍA PIQUITO UNIO FUTBOL SALA MARTORELL A",
    shortName: "BAR CAFETERÍA PIQUITO UNIO FUTBOL SALA MARTORELL",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000677087_pmfsmartorell_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15524",
    fcfClubCode: "15524",
    name: "CE FUTSAL CERVELLO TAPIA CHACON DENTAL A",
    shortName: "CE FUTSAL CERVELLO TAPIA CHACON DENTAL",
    city: "PISTA COBERTA MPAL. XAVIER BALLBER Annex",
    venue: "PISTA COBERTA MPAL. XAVIER BALLBER Annex",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000458778_cervello.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "25730123",
    fcfClubCode: "25730123",
    name: "CE SALA TR3S GAVÀ TALLERES SIAUTO A",
    shortName: "CE SALA TR3S GAVÀ TALLERES SIAUTO",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574918_tr3s-gava_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "1820",
    fcfClubCode: "1820",
    name: "CELLER SANT MIQUEL D'OLÓ A",
    shortName: "CELLER SANT MIQUEL D'OLÓ",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001001270_escut_hd.png",
    disciplines: ["19308236"]
  },
  {
    id: "15584",
    fcfClubCode: "15584",
    name: "AE LES BOTIGUES DE SITGES A",
    shortName: "AE LES BOTIGUES DE SITGES",
    city: "CAN VINADER",
    venue: "PAVELLÓ MPAL. CAN VINADER",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000674587_lesbotigues_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "16104",
    fcfClubCode: "16104",
    name: "AMPOSTA FS A",
    shortName: "AMPOSTA FS",
    city: "AMPOSTA SALA 1",
    venue: "PAVELLÓ MPAL. D´AMPOSTA SALA 1",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000277068_escudo_fondo_blanco.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "29259206",
    fcfClubCode: "29259206",
    name: "HURACANS TRANSPAIS LA SELVA A",
    shortName: "HURACANS TRANSPAIS LA SELVA",
    city: "LA SELVA DEL CAMP",
    venue: "PAVELLÓ MPAL. DE LA SELVA DEL CAMP",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000795442_huracans_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "31520523",
    fcfClubCode: "31520523",
    name: "CEFS FONOLLOSA A",
    shortName: "CEFS FONOLLOSA",
    city: "CALAF",
    venue: "PAVELLÓ MPAL. DE CALAF",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001050509_FONOLLOSA.png",
    disciplines: ["19308236"]
  },
  {
    id: "19997720",
    fcfClubCode: "19997720",
    name: "PRIORAT NORD A",
    shortName: "PRIORAT NORD",
    city: "CORNUDELLA DE MONTSANT",
    venue: "PAVELLÓ MPAL. DE CORNUDELLA DE MONTSANT",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000936802_6489_priorat_nord_cf_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "18470386",
    fcfClubCode: "18470386",
    name: "ESCOLA FUTB. SALA CERVERA A",
    shortName: "ESCOLA FUTB. SALA CERVERA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001051802_ppp.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "16055",
    fcfClubCode: "16055",
    name: "FS VINYOLS-GRUP ARBÓ A",
    shortName: "FS VINYOLS-GRUP ARBÓ",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001041122_ESCUT_BO.png",
    disciplines: ["19308236"]
  },
  {
    id: "29609429",
    fcfClubCode: "29609429",
    name: "CIPTE ALCANAR FS A",
    shortName: "CIPTE ALCANAR FS",
    city: "ALCANAR",
    venue: "PAVELLÓ MPAL. D´ALCANAR",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188078_16948_LES_CASES_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "16065",
    fcfClubCode: "16065",
    name: "FUTSAL VALLS A",
    shortName: "FUTSAL VALLS",
    city: "XAVIER TONDO I VOLPINI",
    venue: "PAVELLÓ MPAL. XAVIER TONDO I VOLPINI",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000665031_futsalvalls_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "15015",
    fcfClubCode: "15015",
    name: "CAN CUYAS A.D., F.S. A",
    shortName: "CAN CUYAS A.D., F.S.",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661677_cancuyas_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "28491261",
    fcfClubCode: "28491261",
    name: "FUTSAL POLARIS FORT PIENC A",
    shortName: "FUTSAL POLARIS FORT PIENC",
    city: "PAVELLÓ CEM MARÍTIM",
    venue: "PAVELLÓ CEM MARÍTIM",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653772_polaris_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "25840053",
    fcfClubCode: "25840053",
    name: "CUBELLES CLUB FUTBOL SALA B",
    shortName: "CUBELLES CLUB FUTBOL SALA",
    city: "PISTA COBERTA MPAL. CUBELLES",
    venue: "PISTA COBERTA MPAL. CUBELLES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000823219_cfsc_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "31844738",
    fcfClubCode: "31844738",
    name: "CARMELO-SUNLIFE FS  A",
    shortName: "CARMELO-SUNLIFE FS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963519_00100_0000962124_IMG_3663.png",
    disciplines: ["19308236"]
  },
  {
    id: "43977667",
    fcfClubCode: "43977667",
    name: "PADRE DAMIAN SSCC  A",
    shortName: "PADRE DAMIAN SSCC",
    city: "PAVELLÓ COL·LEGI PADRE DAMIÁN SAGRATS CORS",
    venue: "PAVELLÓ COL·LEGI PADRE DAMIÁN SAGRATS CORS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000899671_padredamian_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "47013479",
    fcfClubCode: "47013479",
    name: "ESPORTIU MOVIDA DEPORTIVA FS  A",
    shortName: "ESPORTIU MOVIDA DEPORTIVA FS",
    city: "PAVELLÓ CEM MUNDET",
    venue: "PAVELLÓ CEM MUNDET",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188056_15817_Esportiu_Movida_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "46862267",
    fcfClubCode: "46862267",
    name: "POBLENOU FUTBOL CLUB A",
    shortName: "POBLENOU FUTBOL CLUB",
    city: "NOVA ICARIA",
    venue: "PAVELLÓ MPAL. NOVA ICARIA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967749_00100_0000958991_Escudo_4_tintas__1_.png",
    disciplines: ["19308236"]
  },
  {
    id: "43963882",
    fcfClubCode: "43963882",
    name: "JESUÏTES GRÀCIA-COL.LEGI KOSTKA CE A",
    shortName: "JESUÏTES GRÀCIA-COL.LEGI KOSTKA CE",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001201747_unnamed2.png",
    disciplines: ["19308236"]
  },
  {
    id: "49724944",
    fcfClubCode: "49724944",
    name: "AT GENESIS FS CATALUNYA  A",
    shortName: "AT GENESIS FS CATALUNYA",
    city: "PISTA COBERTA MPAL. LA MAQUINISTA",
    venue: "PISTA COBERTA MPAL. LA MAQUINISTA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268550_missatgers.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "15525",
    fcfClubCode: "15525",
    name: "NOU DE LA RAMBLA CFS A",
    shortName: "NOU DE LA RAMBLA CFS",
    city: "PAVELLÓ CEM MARÍTIM",
    venue: "PAVELLÓ CEM MARÍTIM",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000155571_LOGO_2011.png",
    disciplines: ["19308236"]
  },
  {
    id: "9815",
    fcfClubCode: "9815",
    name: "SANT ANDREU AE A",
    shortName: "SANT ANDREU AE",
    city: "PAVELLÓ CEM CAMP DEL FERRO (Pista 3) (3)",
    venue: "PAVELLÓ CEM CAMP DEL FERRO (Pista 3) (3)",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000334967_AESA.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15367",
    fcfClubCode: "15367",
    name: "CENTRE MONTSERRAT XAVIER 1904 CE A",
    shortName: "CENTRE MONTSERRAT XAVIER 1904 CE",
    city: "LA SAGI",
    venue: "PAVELLÓ MPAL. LA SAGI",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000003210_escutCMX1904.png",
    disciplines: ["19308236"]
  },
  {
    id: "15099",
    fcfClubCode: "15099",
    name: "JOVENTUT LES CORTS A",
    shortName: "JOVENTUT LES CORTS",
    city: "L´ILLA  Sala 2",
    venue: "PAVELLÓ MPAL. DE L´ILLA  Sala 2",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000576097_joventut_les_corts_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "15579",
    fcfClubCode: "15579",
    name: "ESTEL VALLSECA A",
    shortName: "ESTEL VALLSECA",
    city: "PISTA COBERTA CEM CREUETA DEL COLL",
    venue: "PISTA COBERTA CEM CREUETA DEL COLL",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000137378_escuts.png",
    disciplines: ["19308236"]
  },
  {
    id: "28485831",
    fcfClubCode: "28485831",
    name: "VITO SPORT ATLÈTIC LES CORTS FUTSAL A",
    shortName: "VITO SPORT ATLÈTIC LES CORTS FUTSAL",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001019194_ESCUDO_ALC.png",
    disciplines: ["19308236"]
  },
  {
    id: "31523767",
    fcfClubCode: "31523767",
    name: "FUTSAL POLARIS CLASSIC A",
    shortName: "FUTSAL POLARIS CLASSIC",
    city: "PAVELLÓ CEM MARÍTIM",
    venue: "PAVELLÓ CEM MARÍTIM",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001232550_15276.png",
    disciplines: ["19308236"]
  },
  {
    id: "47013490",
    fcfClubCode: "47013490",
    name: "FUTSAL COMTAL  A",
    shortName: "FUTSAL COMTAL",
    city: "PISTA COBERTA MPAL. TRES XEMENEIES",
    venue: "PISTA COBERTA MPAL. TRES XEMENEIES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000952844_00100_0000951529_01_Futsal_Comtal_Main.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "50553635",
    fcfClubCode: "50553635",
    name: "CAN CLOS FUTSAL  A",
    shortName: "CAN CLOS FUTSAL",
    city: "PAVELLÓ CEM LA BASCULA EMILIO FERNANDEZ",
    venue: "PAVELLÓ CEM LA BASCULA EMILIO FERNANDEZ",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001018253_ESCUDO_ESCOLA_CAN_CLOS.png",
    disciplines: ["19308236"]
  },
  {
    id: "54327882",
    fcfClubCode: "54327882",
    name: "INFANT JESÚS CLUB ESPORTIU A",
    shortName: "INFANT JESÚS CLUB ESPORTIU",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001176417_16198B.png",
    disciplines: ["19308236"]
  },
  {
    id: "9814",
    fcfClubCode: "9814",
    name: "LLORET C.F.S. A",
    shortName: "LLORET C.F.S.",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "15329",
    fcfClubCode: "15329",
    name: "INTER ESPORTIU MALGRAT CFS A",
    shortName: "INTER ESPORTIU MALGRAT CFS",
    city: "MALGRAT DE MAR",
    venue: "PAVELLÓ MPAL. MALGRAT DE MAR",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001010371_Escut_Inter_Esportiu_Malgrat_Color.png",
    disciplines: ["19308236"]
  },
  {
    id: "16436",
    fcfClubCode: "16436",
    name: "RIUDELLOTS ACE A",
    shortName: "RIUDELLOTS ACE",
    city: "RIUDELLOTS DE LA SELVA",
    venue: "PAVELLÓ MPAL. DE RIUDELLOTS DE LA SELVA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000698805_riudellotsace_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "19665777",
    fcfClubCode: "19665777",
    name: "VALL-LLOBREGA CFS METRE CUBIC A",
    shortName: "VALL-LLOBREGA CFS METRE CUBIC",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000108404_ESCUT.png",
    disciplines: ["19308236"]
  },
  {
    id: "26510468",
    fcfClubCode: "26510468",
    name: "VILAFANT CLUB FUTBOL SALA  A",
    shortName: "VILAFANT CLUB FUTBOL SALA",
    city: "JOEL GONZÁLEZ",
    venue: "PAVELLÓ MPAL. JOEL GONZÁLEZ",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000656812_vilafantfs_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "28856742",
    fcfClubCode: "28856742",
    name: "FUTBOL SALA CALDES DE MALAVELLA A",
    shortName: "FUTBOL SALA CALDES DE MALAVELLA",
    city: "CALDES DE MALAVELLA",
    venue: "PAVELLÓ MPAL. DE CALDES DE MALAVELLA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000648923_caldesfs_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "22136900",
    fcfClubCode: "22136900",
    name: "GIRONA FUTSAL A",
    shortName: "GIRONA FUTSAL",
    city: "PALAU 2",
    venue: "PAVELLÓ MPAL. PALAU 2",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001026404_Escudo_Girona_Futsal__.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "16450",
    fcfClubCode: "16450",
    name: "ATLÈTIC VIDRERES FUTBOL SALA A",
    shortName: "ATLÈTIC VIDRERES FUTBOL SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188091_16450_VIDRERES_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "31943710",
    fcfClubCode: "31943710",
    name: "FONTCOBERTA  CLUB FUTBOL SALA  A",
    shortName: "FONTCOBERTA  CLUB FUTBOL SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000897905_cfsfontcoberta_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "16115",
    fcfClubCode: "16115",
    name: "JOVES DE VIDRERES CFS  A",
    shortName: "JOVES DE VIDRERES CFS",
    city: "VIDRERES",
    venue: "PAVELLÓ MPAL. DE VIDRERES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000897911_jovesvidreres_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "37858777",
    fcfClubCode: "37858777",
    name: "SANT GREGORI ALMOGÀVERS CLUB  A",
    shortName: "SANT GREGORI ALMOGÀVERS CLUB",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000956509_15758_SantGregoriAlmogaversClub_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "45209740",
    fcfClubCode: "45209740",
    name: "FS HOSTALRIQUENC A",
    shortName: "FS HOSTALRIQUENC",
    city: "CAMP DE FUTBOL ZEM D´HOSTALRIC",
    venue: "CAMP DE FUTBOL ZEM D´HOSTALRIC",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000895535_hostalriccfs_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "42000224",
    fcfClubCode: "42000224",
    name: "ESCOLA FUTBOL SALA RIPOLL, CLUB  A",
    shortName: "ESCOLA FUTBOL SALA RIPOLL, CLUB",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "9803",
    fcfClubCode: "9803",
    name: "GAVA LOPEZ ROCA ACADEMY B",
    shortName: "GAVA LOPEZ ROCA ACADEMY",
    city: "JACME MARCH",
    venue: "PAVELLÓ MPAL. JACME MARCH",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001270581_gavafs.png",
    disciplines: ["19308236"]
  },
  {
    id: "21487583",
    fcfClubCode: "21487583",
    name: "FUTSAL MONTPEDROS CLUB A",
    shortName: "FUTSAL MONTPEDROS CLUB",
    city: "SANTA COLOMA DE CERVELLÓ",
    venue: "PAVELLÓ MPAL. DE SANTA COLOMA DE CERVELLÓ",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000212407_IMG-20150604-WA0009.png",
    disciplines: ["19308236"]
  },
  {
    id: "28484566",
    fcfClubCode: "28484566",
    name: "FS SANT VICENÇ DELS HORTS A",
    shortName: "FS SANT VICENÇ DELS HORTS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484931_ESCOLA_FUTBOL_SALA_JORDI_TORRAS_SANT_VICENc_copia.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "31492787",
    fcfClubCode: "31492787",
    name: "CE ATHLETIC TORRE ROJA  B",
    shortName: "CE ATHLETIC TORRE ROJA",
    city: "PODIUM",
    venue: "PAVELLÓ MPAL. PODIUM",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000823560_at_torreroja_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "2893",
    fcfClubCode: "2893",
    name: "Pª REC.SAN FELIU LLOBREGAT A",
    shortName: "Pª REC.SAN FELIU LLOBREGAT",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001223476_RECREATIVA.png",
    disciplines: ["19308236"]
  },
  {
    id: "22412876",
    fcfClubCode: "22412876",
    name: "BEGUES-BCN ASSOCIACIÓ ESPORTIVA A",
    shortName: "BEGUES-BCN ASSOCIACIÓ ESPORTIVA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188277_15684_BEGUES.png",
    disciplines: ["19308236"]
  },
  {
    id: "55902368",
    fcfClubCode: "55902368",
    name: "AT SITGES  A",
    shortName: "AT SITGES",
    city: "PINS VENS",
    venue: "PAVELLÓ MPAL. PINS VENS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001352783_IMG_20260818_WA0004_1_.jpg",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15165",
    fcfClubCode: "15165",
    name: "PALLEJA FS A",
    shortName: "PALLEJA FS",
    city: "PALLEJÀ",
    venue: "PAVELLÓ MPAL. DE PALLEJÀ",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000572488_pallejacfs_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15001",
    fcfClubCode: "15001",
    name: "FS AIGUAFREDA A",
    shortName: "FS AIGUAFREDA",
    city: "CAN PLANTADA",
    venue: "PAVELLÓ MPAL. CAN PLANTADA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000853238_fsaiguafreda_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15051",
    fcfClubCode: "15051",
    name: "CASTELLBISBAL FS A",
    shortName: "CASTELLBISBAL FS",
    city: "CASTELLBISBAL",
    venue: "PAVELLÓ MPAL. DE CASTELLBISBAL",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000664695_fscastellbisbal_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15489",
    fcfClubCode: "15489",
    name: "AUTOS JOAN FS CASSERRES A",
    shortName: "AUTOS JOAN FS CASSERRES",
    city: "CASSERRES",
    venue: "PAVELLÓ MPAL. DE CASSERRES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001038060_CASSERRES.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15302",
    fcfClubCode: "15302",
    name: "LA CASSOLA COLLBATO FS A",
    shortName: "LA CASSOLA COLLBATO FS",
    city: "PISTA COBERTA MPAL. DE COLLBATÓ",
    venue: "PISTA COBERTA MPAL. DE COLLBATÓ",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001201755_ESCUT_COLLABAT_2.png",
    disciplines: ["19308236"]
  },
  {
    id: "18486143",
    fcfClubCode: "18486143",
    name: "ODENA CFS A",
    shortName: "ODENA CFS",
    city: "MESTRE VILA VELL",
    venue: "PAVELLÓ MPAL. MESTRE VILA VELL",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661336_cfsodena_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "15591",
    fcfClubCode: "15591",
    name: "ESCOLA DAINA  ISARD ASS. ESPORT. A",
    shortName: "ESCOLA DAINA  ISARD ASS. ESPORT.",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816425_daina_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "31520685",
    fcfClubCode: "31520685",
    name: "BELLVER CE A",
    shortName: "BELLVER CE",
    city: "BELLVER DE CERDANYA",
    venue: "PAVELLÓ MPAL. DE BELLVER DE CERDANYA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000739335_fsbellver_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "7001892",
    fcfClubCode: "7001892",
    name: "AEE VEDRUNA PUIGCERDÀ A",
    shortName: "AEE VEDRUNA PUIGCERDÀ",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484739_AEE_VEDRUNA_PUIGCERDa.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "40492763",
    fcfClubCode: "40492763",
    name: "TORRELAVIT CFS A",
    shortName: "TORRELAVIT CFS",
    city: "PAVELLÓ ZEM DE TORRELAVIT",
    venue: "PAVELLÓ ZEM DE TORRELAVIT",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001191705_Escut.png",
    disciplines: ["19308236"]
  },
  {
    id: "47011815",
    fcfClubCode: "47011815",
    name: "FUTSAL CORBERA  AE A",
    shortName: "FUTSAL CORBERA  AE",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000951471_15819_Futsal_Corbera_Assoc_Esp_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "54892458",
    fcfClubCode: "54892458",
    name: "AVINYÓ CLUB FUTBOL SALA  A",
    shortName: "AVINYÓ CLUB FUTBOL SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001222356_PHOTO_2026_05_18_10_39_11.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "20110272",
    fcfClubCode: "20110272",
    name: "CE FUTSAL TORTOSA - SERVICIOS AVICOLAS CASALS A",
    shortName: "CE FUTSAL TORTOSA - SERVICIOS AVICOLAS CASALS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188139_15672_FUTSAL_TORTOSA_C.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "16102",
    fcfClubCode: "16102",
    name: "MORA D'EBRE CFS A",
    shortName: "MORA D'EBRE CFS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000576654_mora_ebre_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "35229001",
    fcfClubCode: "35229001",
    name: "MARBEL FUTSAL EXPERIENCE AMPOSTA  A",
    shortName: "MARBEL FUTSAL EXPERIENCE AMPOSTA",
    city: "AMPOSTA 4",
    venue: "PAVELLÓ MPAL. D´AMPOSTA 4",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000669181_expamposta_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "16056",
    fcfClubCode: "16056",
    name: "OH LA LA VILA-SECA FS A",
    shortName: "OH LA LA VILA-SECA FS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000166251_Vilaseca.png",
    disciplines: ["19308236"]
  },
  {
    id: "28675215",
    fcfClubCode: "28675215",
    name: "AULA ESPORT REUS A",
    shortName: "AULA ESPORT REUS",
    city: "POLILLEUGER CIUTAT DE REUS",
    venue: "PAVELLÓ MPAL. POLILLEUGER CIUTAT DE REUS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001106064_aula.PNG",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "16093",
    fcfClubCode: "16093",
    name: "CFS RIUDECANYES A",
    shortName: "CFS RIUDECANYES",
    city: "BOTARELL",
    venue: "PAVELLÓ MPAL. DE BOTARELL",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000747582_riudecanyes_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "21841739",
    fcfClubCode: "21841739",
    name: "CASTELL D'OR VILA-RODONA CFS A",
    shortName: "CASTELL D'OR VILA-RODONA CFS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000808733_cfsvilarodona_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "16938",
    fcfClubCode: "16938",
    name: "L'AMPOLLA CFS A",
    shortName: "L'AMPOLLA CFS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000045190_escut.png",
    disciplines: ["19308236"]
  },
  {
    id: "16054",
    fcfClubCode: "16054",
    name: "CFS MEDITERRANI JOSEP CASADO ASSESSORS A",
    shortName: "CFS MEDITERRANI JOSEP CASADO ASSESSORS",
    city: "PALAU MPAL. DE CAMBRILS (1)",
    venue: "PALAU MPAL. DE CAMBRILS (1)",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000814510_cambirlsM_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "3001",
    fcfClubCode: "3001",
    name: "GIMNASTIC TARRAGONA A",
    shortName: "GIMNASTIC TARRAGONA",
    city: "PAVELLÓ CLUB GIMNÀSTIC TARRAGONA",
    venue: "PAVELLÓ CLUB GIMNÀSTIC TARRAGONA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000760745_nastic_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "16077",
    fcfClubCode: "16077",
    name: "RAPITENC CFS A",
    shortName: "RAPITENC CFS",
    city: "SANT CARLES DE LA RÀPITA (Annex) Annex",
    venue: "PAVELLÓ MPAL. DE SANT CARLES DE LA RÀPITA (Annex) Annex",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963480_00100_0000943757_RAPITENC_ESCUT_.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "16095",
    fcfClubCode: "16095",
    name: "BOTARELL FC A",
    shortName: "BOTARELL FC",
    city: "BOTARELL",
    venue: "PAVELLÓ MPAL. DE BOTARELL",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000894174_botarellfc_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "34833839",
    fcfClubCode: "34833839",
    name: "ARBECA, CF. SALA  A",
    shortName: "ARBECA, CF. SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000913926_arbeca200.png",
    disciplines: ["19308236"]
  },
  {
    id: "37449561",
    fcfClubCode: "37449561",
    name: "FUTBOL SALA VINAIXA A",
    shortName: "FUTBOL SALA VINAIXA",
    city: "PISTA MPAL. DE VINAIXA",
    venue: "PISTA MPAL. DE VINAIXA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190097_16161_Vinaixa_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "4210",
    fcfClubCode: "4210",
    name: "TORRES DE SEGRE CLUB ESPORTIU A",
    shortName: "TORRES DE SEGRE CLUB ESPORTIU",
    city: "TORRES DE SEGRE",
    venue: "PAVELLÓ MPAL. TORRES DE SEGRE",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000582774_cet_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "40550895",
    fcfClubCode: "40550895",
    name: "INTER ALCARRÀS - GRUP GEVADRI B",
    shortName: "INTER ALCARRÀS - GRUP GEVADRI",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001229745_ALCARRAS.png",
    disciplines: ["19308236"]
  },
  {
    id: "47013483",
    fcfClubCode: "47013483",
    name: "ALFARRÀS, ASSOC. ACCIÓ  A",
    shortName: "ALFARRÀS, ASSOC. ACCIÓ",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188058_15818_ALFARRAS_AE_E.png",
    disciplines: ["19308236"]
  },
  {
    id: "51540672",
    fcfClubCode: "51540672",
    name: "CERVIÀ, CLUB FUTBOL SALA  A",
    shortName: "CERVIÀ, CLUB FUTBOL SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188196_16187_CERVIA_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "58126190",
    fcfClubCode: "58126190",
    name: "ALBELDA FUTSAL  A",
    shortName: "ALBELDA FUTSAL",
    city: "ALMENAR",
    venue: "PAVELLÓ MPAL. D´ALMENAR",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001225685_ALBELDA.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "58193906",
    fcfClubCode: "58193906",
    name: "ALMENAR FUTSAL, ASSOC. ESP.  A",
    shortName: "ALMENAR FUTSAL, ASSOC. ESP.",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268547_almenar.png",
    disciplines: ["19308236"]
  },
  {
    id: "59309357",
    fcfClubCode: "59309357",
    name: "CFS IVARS DE NOGUERA. A",
    shortName: "CFS IVARS DE NOGUERA.",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001381411_CF_Sala_IDN_HD.png",
    disciplines: ["19308236"]
  },
  {
    id: "43972220",
    fcfClubCode: "43972220",
    name: "F.S ELS ALAMÚS  A",
    shortName: "F.S ELS ALAMÚS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001026399_escut_fsalamus.png",
    disciplines: ["19308236"]
  },
  {
    id: "50769287",
    fcfClubCode: "50769287",
    name: "FUTSAL BELL-LLOC PREBOCA A",
    shortName: "FUTSAL BELL-LLOC PREBOCA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188102_16177_FUTSAL_BELL_LLOC_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "50619606",
    fcfClubCode: "50619606",
    name: "MONTOLIU DE LLEIDA, FUTBOL SALA A",
    shortName: "MONTOLIU DE LLEIDA, FUTBOL SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001025636_IMG_0919.png",
    disciplines: ["19308236"]
  },
  {
    id: "51053455",
    fcfClubCode: "51053455",
    name: "FUTSAL SIDAMON  A",
    shortName: "FUTSAL SIDAMON",
    city: "PISTA COBERTA MPAL. DE SIDAMON",
    venue: "PISTA COBERTA MPAL. DE SIDAMON",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001031631_16178_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "4078",
    fcfClubCode: "4078",
    name: "ROSSELLO, C.F. A",
    shortName: "ROSSELLO, C.F.",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178316_4078_RosselloB.png",
    disciplines: ["19308236"]
  },
  {
    id: "55082070",
    fcfClubCode: "55082070",
    name: "TERMENS, CLUB FUTBOL SALA  A",
    shortName: "TERMENS, CLUB FUTBOL SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001283312_term.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "58138890",
    fcfClubCode: "58138890",
    name: "MIRALCAMP, C.D.  A",
    shortName: "MIRALCAMP, C.D.",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268536_miralc.png",
    disciplines: ["19308236"]
  },
  {
    id: "51165115",
    fcfClubCode: "51165115",
    name: "IVARS, CLUB FUTBOL SALA  A",
    shortName: "IVARS, CLUB FUTBOL SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001053604_inva.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "58136716",
    fcfClubCode: "58136716",
    name: "ALFARRAS BAR LA TABERNA , C.E. SALA  A",
    shortName: "ALFARRAS BAR LA TABERNA , C.E. SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000004291_escudo.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "31523758",
    fcfClubCode: "31523758",
    name: "BELLAGUARDA CLUB FUTBOL SALA  A",
    shortName: "BELLAGUARDA CLUB FUTBOL SALA",
    city: "MAIALS",
    venue: "PAVELLÓ MPAL. DE MAIALS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000600301_bellaguarda_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "34833844",
    fcfClubCode: "34833844",
    name: "BENAVENT, CF SALA  A",
    shortName: "BENAVENT, CF SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190051_16158_Benavent_CFS_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "35325722",
    fcfClubCode: "35325722",
    name: "VILA-SANA, FUTBOL SALA  A",
    shortName: "VILA-SANA, FUTBOL SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000675420_vilasanafs_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "16865",
    fcfClubCode: "16865",
    name: "TORRENTE F.SALA B",
    shortName: "TORRENTE F.SALA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485171_KENSU-FRAGA_F.S._copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "50590200",
    fcfClubCode: "50590200",
    name: "FUTSAL  ALTAFULLA  A",
    shortName: "FUTSAL  ALTAFULLA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001029135_fsa.png",
    disciplines: ["19308236"]
  },
  {
    id: "7012509",
    fcfClubCode: "7012509",
    name: "FUTSALPAX TARRAGONA CE A",
    shortName: "FUTSALPAX TARRAGONA CE",
    city: "SANT SALVADOR",
    venue: "PAVELLÓ MPAL. DE SANT SALVADOR",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000936806_16939_futbolpax_tarragona_ce_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "19591905",
    fcfClubCode: "19591905",
    name: "PUERTAS MORENO CFS VENDRELL A",
    shortName: "PUERTAS MORENO CFS VENDRELL",
    city: "SANTA MARIA DEL MAR",
    venue: "PAVELLÓ MPAL. SANTA MARIA DEL MAR",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000665425_efsvendrell_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "47324628",
    fcfClubCode: "47324628",
    name: "CFS DERTOCHIP CAMARLES A",
    shortName: "CFS DERTOCHIP CAMARLES",
    city: "CAMARLES",
    venue: "PAVELLÓ MPAL. DE CAMARLES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001381466_15823_Dertochip.png",
    disciplines: ["19308236"]
  },
  {
    id: "3018",
    fcfClubCode: "3018",
    name: "FUTBOL SALA FLIX A",
    shortName: "FUTBOL SALA FLIX",
    city: "FLIX",
    venue: "PAVELLÓ MPAL. DE FLIX",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484961_FLIX,_J.D._copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "18475174",
    fcfClubCode: "18475174",
    name: "LA POBLA MAFUMET FUNDACIÓ PEF A",
    shortName: "LA POBLA MAFUMET FUNDACIÓ PEF",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000267099_escudo_pobla.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "3311",
    fcfClubCode: "3311",
    name: "FS TIVISSA  A",
    shortName: "FS TIVISSA",
    city: "POLIESPORTIU DE TIVISSA",
    venue: "PAVELLÓ MPAL. POLIESPORTIU DE TIVISSA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485988_TIVISSA,_C.E._copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "34799270",
    fcfClubCode: "34799270",
    name: "PRETENSADOS ARNAL BATEA CFS A",
    shortName: "PRETENSADOS ARNAL BATEA CFS",
    city: "BATEA",
    venue: "PAVELLÓ MPAL. DE BATEA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000663241_bateah_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "47627166",
    fcfClubCode: "47627166",
    name: "FS MONTBRIO CA A",
    shortName: "FS MONTBRIO CA",
    city: "MONTBRIÓ",
    venue: "PAVELLÓ MPAL. MONTBRIÓ",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000957768_15827_Club_Atletic_Montbrio_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "35295020",
    fcfClubCode: "35295020",
    name: "CFS LA PRESENTACIÓ REUS  A",
    shortName: "CFS LA PRESENTACIÓ REUS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000823218_lapresentacio_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "7002705",
    fcfClubCode: "7002705",
    name: "FUTSAL BOT A",
    shortName: "FUTSAL BOT",
    city: "BOT",
    venue: "PAVELLÓ MPAL. DE BOT",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000005582_escut bot.png",
    disciplines: ["19308236"]
  },
  {
    id: "15046108",
    fcfClubCode: "15046108",
    name: "CFS REUS  A",
    shortName: "CFS REUS",
    city: "PAVELLÓ OLIMPIC DE REUS (1)",
    venue: "PAVELLÓ OLIMPIC DE REUS (1)",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000848895_cfsreus_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "16127",
    fcfClubCode: "16127",
    name: "CFS EL CATLLAR AT. A",
    shortName: "CFS EL CATLLAR AT.",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000758937_elcatllarfs_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "3298",
    fcfClubCode: "3298",
    name: "CFS VANDELLÒS A",
    shortName: "CFS VANDELLÒS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000326746_escut_1.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "16059",
    fcfClubCode: "16059",
    name: "CFS LA POBLA DE MONTORNES - RECASENS A",
    shortName: "CFS LA POBLA DE MONTORNES - RECASENS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000110439_LOGO_FUTBOL.png",
    disciplines: ["19308236"]
  },
  {
    id: "40745280",
    fcfClubCode: "40745280",
    name: "INTER LA SELVA CFS A",
    shortName: "INTER LA SELVA CFS",
    city: "LA SELVA DEL CAMP",
    venue: "PAVELLÓ MPAL. DE LA SELVA DEL CAMP",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820650_zteam_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "3319",
    fcfClubCode: "3319",
    name: "ESPORT CLUB SARRALENC A",
    shortName: "ESPORT CLUB SARRALENC",
    city: "SARRAL",
    venue: "PAVELLÓ MPAL. DE SARRAL",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001026402_0.png",
    disciplines: ["19308236"]
  },
  {
    id: "47441330",
    fcfClubCode: "47441330",
    name: "CE PUIGPELAT A",
    shortName: "CE PUIGPELAT",
    city: "PUIGPELAT",
    venue: "PAVELLÓ MPAL. PUIGPELAT",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963101_15822_CE_Puigpelat_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15605",
    fcfClubCode: "15605",
    name: "PLATENSE CALAFELL  A",
    shortName: "PLATENSE CALAFELL",
    city: "JAUME VILAMAJÓ",
    venue: "PAVELLÓ MPAL. JAUME VILAMAJÓ",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188146_15605_PLATENSE_B.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "16006",
    fcfClubCode: "16006",
    name: "EL MORELL CFS A",
    shortName: "EL MORELL CFS",
    city: "L MORELL",
    venue: "PAVELLÓ MPAL. DEL MORELL",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574645_elmorell_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "54327845",
    fcfClubCode: "54327845",
    name: "OLIMPIC CLUB PIRA AE A",
    shortName: "OLIMPIC CLUB PIRA AE",
    city: "PIRA",
    venue: "PAVELLÓ MPAL. DE PIRA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178310_3439_PiraC.png",
    disciplines: ["19308236"]
  },
  {
    id: "54529438",
    fcfClubCode: "54529438",
    name: "TORREDEMBARRA FUTSAL CE A",
    shortName: "TORREDEMBARRA FUTSAL CE",
    city: "PAVELLÓ ZEM SANT JORDI",
    venue: "PAVELLÓ ZEM SANT JORDI",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188238_16202_TORREDEMBARRA_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "40614475",
    fcfClubCode: "40614475",
    name: "L'ALEIXAR FS A",
    shortName: "L'ALEIXAR FS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000823561_laleixar_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "3316",
    fcfClubCode: "3316",
    name: "CASTELLVELL DEL CAMP CF A",
    shortName: "CASTELLVELL DEL CAMP CF",
    city: "PISTA COBERTA MPAL. LA PISTA",
    venue: "PISTA COBERTA MPAL. LA PISTA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001232552_3316.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "3344",
    fcfClubCode: "3344",
    name: "MASPUJOLS UE A",
    shortName: "MASPUJOLS UE",
    city: "PISTA MPAL. DE L´ALEIXAR",
    venue: "PISTA MPAL. DE L´ALEIXAR",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000003202_maspu escut negre.png",
    disciplines: ["19308236"]
  },
  {
    id: "58139151",
    fcfClubCode: "58139151",
    name: "FUTSAL MONTSANT REUS  A",
    shortName: "FUTSAL MONTSANT REUS",
    city: "PAVELLÓ COL·LEGI LA SALLE REUS",
    venue: "PAVELLÓ COL·LEGI LA SALLE REUS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001381463_3443_Montsant02.png",
    disciplines: ["19308236"]
  },
  {
    id: "25932127",
    fcfClubCode: "25932127",
    name: "ELISABETH DE SALOU AEE A",
    shortName: "ELISABETH DE SALOU AEE",
    city: "PISTA ESCOLA ELISABETH SALOU",
    venue: "PISTA ESCOLA ELISABETH SALOU",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000275743_Logo_Elisabeth.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "15432",
    fcfClubCode: "15432",
    name: "CFS SANT CLIMENT B",
    shortName: "CFS SANT CLIMENT",
    city: "SANT CLIMENT DE LLOBREGAT",
    venue: "PAVELLÓ MPAL. DE SANT CLIMENT DE LLOBREGAT",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485620_SANT_CLIMENT_2001,F.S._copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "40502933",
    fcfClubCode: "40502933",
    name: "FUTSAL SANT FELIU  A",
    shortName: "FUTSAL SANT FELIU",
    city: "ANDREY XEPKIN",
    venue: "PAVELLÓ MPAL. ANDREY XEPKIN",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820666_fs_santfeliu_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "21218418",
    fcfClubCode: "21218418",
    name: "CFS VILANOVA C",
    shortName: "CFS VILANOVA",
    city: "PISTA COBERTA CEM ISAAC GÁLVEZ Annex",
    venue: "PISTA COBERTA CEM ISAAC GÁLVEZ Annex",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001111945_vnt.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "21156805",
    fcfClubCode: "21156805",
    name: "CERRO CLUB DEPORTIVO B",
    shortName: "CERRO CLUB DEPORTIVO",
    city: "PISTA IES TURÓ DE ROQUETES",
    venue: "PISTA IES TURÓ DE ROQUETES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001163139_CerroPNG2.png",
    disciplines: ["19308236"]
  },
  {
    id: "3358",
    fcfClubCode: "3358",
    name: "PORRERA  UNIO ESPORTIVA A",
    shortName: "PORRERA  UNIO ESPORTIVA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000010560_ESCUTcarnet.png",
    disciplines: ["19308236"]
  },
  {
    id: "51163646",
    fcfClubCode: "51163646",
    name: "FS RIUDOMS A",
    shortName: "FS RIUDOMS",
    city: "RIUDOMS",
    venue: "PAVELLÓ MPAL. DE RIUDOMS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001130292_escudo_fs_riudoms_2025.png",
    disciplines: ["19308236"]
  },
  {
    id: "44228381",
    fcfClubCode: "44228381",
    name: "INTER RASQUERA  A",
    shortName: "INTER RASQUERA",
    city: "PISTA CEIP DE RASQUERA",
    venue: "PISTA CEIP DE RASQUERA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000889718_interrasquera_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15601",
    fcfClubCode: "15601",
    name: "CAPÇANES FS A",
    shortName: "CAPÇANES FS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000019497_Escudo_CAPCANES_FS.png",
    disciplines: ["19308236"]
  },
  {
    id: "40688382",
    fcfClubCode: "40688382",
    name: "MASROIG FUTSAL  A",
    shortName: "MASROIG FUTSAL",
    city: "PISTA MPAL. EL MASROIG",
    venue: "PISTA MPAL. EL MASROIG",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000826565_masroig_futsal_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "47589418",
    fcfClubCode: "47589418",
    name: "BENIFALLET CFS A",
    shortName: "BENIFALLET CFS",
    city: "PISTA MPAL. FUTBOL SALA BENIFALLET",
    venue: "PISTA MPAL. FUTBOL SALA BENIFALLET",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001045282_Logo_en_verd_Mesa_de_trabajo_1.png",
    disciplines: ["19308236"]
  },
  {
    id: "40569556",
    fcfClubCode: "40569556",
    name: "ELS GUIAMETS FS A",
    shortName: "ELS GUIAMETS FS",
    city: "PISTA MPAL. D´ELS GUIAMETS",
    venue: "PISTA MPAL. D´ELS GUIAMETS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921829_15779_Els_Guiamets_FS_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "3355",
    fcfClubCode: "3355",
    name: "RIUDECOLS  UD A",
    shortName: "RIUDECOLS  UD",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000002944_Escut U. D. RIUDECOLS color.png",
    disciplines: ["19308236"]
  },
  {
    id: "55426001",
    fcfClubCode: "55426001",
    name: "FS VILALBA  A",
    shortName: "FS VILALBA",
    city: "PISTA ZEM DE VILLALBA DELS ARCS",
    venue: "PISTA ZEM DE VILLALBA DELS ARCS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188179_16211_VILALBA_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "16121",
    fcfClubCode: "16121",
    name: "MORA NOVA JE A",
    shortName: "MORA NOVA JE",
    city: "MÓRA LA NOVA",
    venue: "PAVELLÓ MPAL. DE MÓRA LA NOVA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188076_joventut_esportiva_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "54692633",
    fcfClubCode: "54692633",
    name: "CFS LA SÉNIA A",
    shortName: "CFS LA SÉNIA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001113648_transparent_2.png",
    disciplines: ["19308236"]
  },
  {
    id: "27418688",
    fcfClubCode: "27418688",
    name: "AES LA SÉNIA-STOCKPLUS A",
    shortName: "AES LA SÉNIA-STOCKPLUS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000662159_lasenia_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "16119",
    fcfClubCode: "16119",
    name: "CFS ROQUETES A",
    shortName: "CFS ROQUETES",
    city: "ROQUETES",
    venue: "PAVELLÓ MPAL. DE ROQUETES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000003349_cfs roquetes.png",
    disciplines: ["19308236"]
  },
  {
    id: "16078",
    fcfClubCode: "16078",
    name: "LAGUNA CFS A",
    shortName: "LAGUNA CFS",
    city: "PALAU MPAL. DE CAMBRILS (1)",
    venue: "PALAU MPAL. DE CAMBRILS (1)",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190029_16078_Laguna_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "50619587",
    fcfClubCode: "50619587",
    name: "AFS DELTEBRE A",
    shortName: "AFS DELTEBRE",
    city: "L DELTA",
    venue: "PAVELLÓ MPAL. DEL DELTA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001226385_AFSDELTEBRE.jpg",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "3390",
    fcfClubCode: "3390",
    name: "MIAMI MULTIESPORTIVA A",
    shortName: "MIAMI MULTIESPORTIVA",
    city: "MIAMI PLATJA",
    venue: "PAVELLÓ MPAL. DE MIAMI PLATJA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178298_3390_Miamib.png",
    disciplines: ["19308236"]
  },
  {
    id: "47489342",
    fcfClubCode: "47489342",
    name: "VILANOVA D'ESCORNALBOU FS A",
    shortName: "VILANOVA D'ESCORNALBOU FS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963107_15826_VilanovaDEsconalbou_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "54885711",
    fcfClubCode: "54885711",
    name: "FUTSAL ROQUETES A",
    shortName: "FUTSAL ROQUETES",
    city: "ROQUETES",
    venue: "PAVELLÓ MPAL. DE ROQUETES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001117659_IMG_20250729_WA0000.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "3034",
    fcfClubCode: "3034",
    name: "L'AMETLLA DE MAR SCER A",
    shortName: "L'AMETLLA DE MAR SCER",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001009592_SCER_Escut.png",
    disciplines: ["19308236"]
  },
  {
    id: "25985566",
    fcfClubCode: "25985566",
    name: "LLEVANT DE  MANACOR AE",
    shortName: "LLEVANT DE  MANACOR AE",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000831213_manacorfs_100.png",
    disciplines: ["19308236"]
  },
  {
    id: "15120",
    fcfClubCode: "15120",
    name: "LES CORTS UBAE AE A",
    shortName: "LES CORTS UBAE AE",
    city: "L´ILLA  Sala 1",
    venue: "PAVELLÓ MPAL. DE L´ILLA  Sala 1",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001194949_LOGO_50_COLOR.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "39145130",
    fcfClubCode: "39145130",
    name: "BAR GOST FS - METALNOX BALEAR CALVIA",
    shortName: "BAR GOST FS - METALNOX BALEAR CALVIA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000751090_unnamed.png",
    disciplines: ["19308236"]
  },
  {
    id: "19648870",
    fcfClubCode: "19648870",
    name: "ILLES BALEARS PALMA FUTSAL",
    shortName: "ILLES BALEARS PALMA FUTSAL",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000284217_manacor.png",
    disciplines: ["19308236"]
  },
  {
    id: "18479625",
    fcfClubCode: "18479625",
    name: "OAR GRÀCIA SABADELL A",
    shortName: "OAR GRÀCIA SABADELL",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178358_6468_OarB.png",
    disciplines: ["19308236"]
  },
  {
    id: "15381",
    fcfClubCode: "15381",
    name: "PREMIA DE MAR CFS A",
    shortName: "PREMIA DE MAR CFS",
    city: "VORAMAR",
    venue: "PAVELLÓ MPAL. VORAMAR",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000034829_ESCUDO.png",
    disciplines: ["19308236"]
  },
  {
    id: "15286",
    fcfClubCode: "15286",
    name: "FS OLESA A",
    shortName: "FS OLESA",
    city: "SALVADOR BOADA",
    venue: "PAVELLÓ MPAL. SALVADOR BOADA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000582759_olesa_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "40532145",
    fcfClubCode: "40532145",
    name: "CORET AE  A",
    shortName: "CORET AE",
    city: "LA COLINA",
    venue: "PAVELLÓ MPAL. LA COLINA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001066569_coret.png",
    disciplines: ["19308236"]
  },
  {
    id: "15132",
    fcfClubCode: "15132",
    name: "MARISTES SANTS LES CORTS CE A",
    shortName: "MARISTES SANTS LES CORTS CE",
    city: "PISTA COL·LEGI MARISTES SANTS-LES CORTS",
    venue: "PISTA COL·LEGI MARISTES SANTS-LES CORTS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000149860_Logo_JPG.png",
    disciplines: ["19308236"]
  },
  {
    id: "7000676",
    fcfClubCode: "7000676",
    name: "HORTA FUTSAL-EPTERON FISIOTERAPIA A",
    shortName: "HORTA FUTSAL-EPTERON FISIOTERAPIA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963340_15615_Horta_Futsal_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "28485004",
    fcfClubCode: "28485004",
    name: "CLUB ESPORTIU LA SALLE GRACIA A",
    shortName: "CLUB ESPORTIU LA SALLE GRACIA",
    city: "PISTA ESCOLA LA SALLE GRÀCIA",
    venue: "PISTA ESCOLA LA SALLE GRÀCIA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178372_La_SalleB.png",
    disciplines: ["19308236"]
  },
  {
    id: "44363538",
    fcfClubCode: "44363538",
    name: "CES BOSCO ROCAFORT B",
    shortName: "CES BOSCO ROCAFORT",
    city: "PISTA COBERTA MPAL. TRES XEMENEIES",
    venue: "PISTA COBERTA MPAL. TRES XEMENEIES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190099_15801_Bosco.png",
    disciplines: ["19308236"]
  },
  {
    id: "15198",
    fcfClubCode: "15198",
    name: "FS SANT CELONI JUVENIL A",
    shortName: "FS SANT CELONI JUVENIL",
    city: "L SOT DE LES GRANOTES",
    venue: "PAVELLÓ MPAL. DEL SOT DE LES GRANOTES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000974978_Picsart_23_09_29_13_19_03_924.png",
    disciplines: ["19308236"]
  },
  {
    id: "9839",
    fcfClubCode: "9839",
    name: "SANT ANDREU DE LA BARCA CFS A",
    shortName: "SANT ANDREU DE LA BARCA CFS",
    city: "PAVELLÓ CEM ONZE DE SETEMBRE",
    venue: "PAVELLÓ CEM ONZE DE SETEMBRE",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816277_standreu_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15403",
    fcfClubCode: "15403",
    name: "EFS MASQUEFA A",
    shortName: "EFS MASQUEFA",
    city: "MASQUEFA",
    venue: "PAVELLÓ MPAL. DE MASQUEFA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653359_masquefa_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "6036",
    fcfClubCode: "6036",
    name: "BASE MONTCADA CLUB DE FUTBOL A",
    shortName: "BASE MONTCADA CLUB DE FUTBOL",
    city: "PISTA COBERTA ZEM CENTRE (1)",
    venue: "PISTA COBERTA ZEM CENTRE (1)",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000830734_base_montcada_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "43980506",
    fcfClubCode: "43980506",
    name: "MARINA POU FUTBOL SALA  AD A",
    shortName: "MARINA POU FUTBOL SALA  AD",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000913925_15797_marinapoufutbolsalaad_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "54460078",
    fcfClubCode: "54460078",
    name: "FUTSAL GALZERAN SANT FOST A",
    shortName: "FUTSAL GALZERAN SANT FOST",
    city: "I DE SANT FOST DE CAMPSENTELLES",
    venue: "PAVELLÓ MPAL. I DE SANT FOST DE CAMPSENTELLES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001231040_FOST.png",
    disciplines: ["19308236"]
  },
  {
    id: "15414",
    fcfClubCode: "15414",
    name: "BABAR AE A",
    shortName: "BABAR AE",
    city: "PISTA COBERTA CEM GUINEUETA",
    venue: "PISTA COBERTA CEM GUINEUETA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001222352_Log_Escut_BABAR_transp.png",
    disciplines: ["19308236"]
  },
  {
    id: "38436549",
    fcfClubCode: "38436549",
    name: "FUTSAL DANTE 2019 CE A",
    shortName: "FUTSAL DANTE 2019 CE",
    city: "PISTA COBERTA ESCOLA PIA DE SARRIÀ",
    venue: "PISTA COBERTA ESCOLA PIA DE SARRIÀ",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000830134_futsal_dante_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "15534",
    fcfClubCode: "15534",
    name: "ABRERA CLUB ESPORTIU GRUP CORP A",
    shortName: "ABRERA CLUB ESPORTIU GRUP CORP",
    city: "ABRERA",
    venue: "PAVELLÓ MPAL. D´ABRERA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000572537_abrerafs_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "40936087",
    fcfClubCode: "40936087",
    name: "PENYA BLAUGRANA SANT ESTEVE SESROVIRES  A",
    shortName: "PENYA BLAUGRANA SANT ESTEVE SESROVIRES",
    city: "PAVELLÓ CEM DE SANT ESTEVE SESROVIRES",
    venue: "PAVELLÓ CEM DE SANT ESTEVE SESROVIRES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820675_pb_sesrovires_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "25838747",
    fcfClubCode: "25838747",
    name: "LA NOVA ESQUERRA CF A",
    shortName: "LA NOVA ESQUERRA CF",
    city: "PAVELLÓ CEM LA BASCULA EMILIO FERNANDEZ",
    venue: "PAVELLÓ CEM LA BASCULA EMILIO FERNANDEZ",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967726_00100_0000965012_escut.png",
    disciplines: ["19308236"]
  },
  {
    id: "1093",
    fcfClubCode: "1093",
    name: "POBLE NOU AT A",
    shortName: "POBLE NOU AT",
    city: "PISTA COBERTA MPAL. LA MAQUINISTA",
    venue: "PISTA COBERTA MPAL. LA MAQUINISTA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000310887_Logo_Facebook.fw.png",
    disciplines: ["19308236"]
  },
  {
    id: "31917788",
    fcfClubCode: "31917788",
    name: "C.F.S. SITGES  A",
    shortName: "C.F.S. SITGES",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001312706_chiches.jpg",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15358",
    fcfClubCode: "15358",
    name: "FUTSAL LLUIS MILLET A",
    shortName: "FUTSAL LLUIS MILLET",
    city: "PISTA MPAL. NOU OLIVERES",
    venue: "PISTA MPAL. NOU OLIVERES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001226558_MILLET.png",
    disciplines: ["19308236"]
  },
  {
    id: "35089771",
    fcfClubCode: "35089771",
    name: "MARISTES ADEMAR CLUB ESPORTIU  A",
    shortName: "MARISTES ADEMAR CLUB ESPORTIU",
    city: "PISTA CLUB MARISTES CHAMPAGNAT",
    venue: "PISTA CLUB MARISTES CHAMPAGNAT",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000913906_alguaire_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "55462667",
    fcfClubCode: "55462667",
    name: "SANT ADRIÀ FUTSAL  A",
    shortName: "SANT ADRIÀ FUTSAL",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001127612_ast.png",
    disciplines: ["19308236"]
  },
  {
    id: "55063363",
    fcfClubCode: "55063363",
    name: "AFA LA LLAUNA - BADALONA VII A",
    shortName: "AFA LA LLAUNA - BADALONA VII",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188159_16209_La_LLauna_C.png",
    disciplines: ["19308236"]
  },
  {
    id: "15545143",
    fcfClubCode: "15545143",
    name: "COL. SANTO ANGEL/CCR BAIXSUD DE GAVÁ A",
    shortName: "COL. SANTO ANGEL/CCR BAIXSUD DE GAVÁ",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001382869_CCRBAIXSUD.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "15249",
    fcfClubCode: "15249",
    name: "ESCOLA FUTBOL SALA VILANOVA DEL CAMÍ A",
    shortName: "ESCOLA FUTBOL SALA VILANOVA DEL CAMÍ",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000821628_ef_vilanova_200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "35886195",
    fcfClubCode: "35886195",
    name: "EFS GRÈVOL A",
    shortName: "EFS GRÈVOL",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001138342_logo_sin_fondo.png",
    disciplines: ["19308236"]
  },
  {
    id: "1011",
    fcfClubCode: "1011",
    name: "EUROPA CE B",
    shortName: "EUROPA CE",
    city: "L CARMEL",
    venue: "PAVELLÓ MPAL. DEL CARMEL",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000735880_europa_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "34766019",
    fcfClubCode: "34766019",
    name: "MONTBLANC CFS A",
    shortName: "MONTBLANC CFS",
    city: "PAVELLÓ CEM JOSEP GOMIS",
    venue: "PAVELLÓ CEM JOSEP GOMIS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000656054_montblancfs_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "28484555",
    fcfClubCode: "28484555",
    name: "JESUÏTES EL CLOT CLUB ESPORTIU  A",
    shortName: "JESUÏTES EL CLOT CLUB ESPORTIU",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001127609_Logo_Club_Clot__11_.png",
    disciplines: ["19308236"]
  },
  {
    id: "1032",
    fcfClubCode: "1032",
    name: "MARTINENC FC B",
    shortName: "MARTINENC FC",
    city: "PAVELLÓ CEM GUINARDÓ",
    venue: "PAVELLÓ CEM GUINARDÓ",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000577607_martinenc-200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "54281689",
    fcfClubCode: "54281689",
    name: "SD ESPANYOL  B",
    shortName: "SD ESPANYOL",
    city: "PAVELLÓ COL·LEGI MAJOR SANT JORDI",
    venue: "PAVELLÓ COL·LEGI MAJOR SANT JORDI",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001111952_SDE_removebg_preview.png",
    disciplines: ["19308236"]
  },
  {
    id: "2640",
    fcfClubCode: "2640",
    name: "FONT-RUBI CE A",
    shortName: "FONT-RUBI CE",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001127603_IMG_0306.png",
    disciplines: ["19308236"]
  },
  {
    id: "15386",
    fcfClubCode: "15386",
    name: "SANTPEDOR C.E.F.S. A",
    shortName: "SANTPEDOR C.E.F.S.",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000951479_15386_Santpedor_Futbol_Sala_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "15705054",
    fcfClubCode: "15705054",
    name: "SAFA HORTA A",
    shortName: "SAFA HORTA",
    city: "PAVELLÓ CLUB SAGRADA FAMÍLIA HORTA",
    venue: "PAVELLÓ CLUB SAGRADA FAMÍLIA HORTA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001153202_colegi_safa_horta_blau.png",
    disciplines: ["19308236"]
  },
  {
    id: "31629681",
    fcfClubCode: "31629681",
    name: "SANT ANTONI FUTSAL ASSOC. AFVI B",
    shortName: "SANT ANTONI FUTSAL ASSOC. AFVI",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188131_15729_SANT_ANTONI_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "4176",
    fcfClubCode: "4176",
    name: "FUTSAL SERÒS ESPORTIU  A",
    shortName: "FUTSAL SERÒS ESPORTIU",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000748758_escolaponent_200x200.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "15355",
    fcfClubCode: "15355",
    name: "IPSE EL PILAR CE A",
    shortName: "IPSE EL PILAR CE",
    city: "PISTA ESCOLA IPSE",
    venue: "PISTA ESCOLA IPSE",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000119218_IPSE_ok1.png",
    disciplines: ["19308236"]
  },
  {
    id: "25676733",
    fcfClubCode: "25676733",
    name: "CFS AGRAMUNT TORRONS VICENS B",
    shortName: "CFS AGRAMUNT TORRONS VICENS",
    city: "AGRAMUNT",
    venue: "PAVELLÓ MPAL. D´AGRAMUNT",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000262877_escut_CFS_AGRAMUNT.png",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "42700847",
    fcfClubCode: "42700847",
    name: "UE PERAMOLA FS CADET A",
    shortName: "UE PERAMOLA FS CADET",
    city: "PISTA MPAL. DE PERAMOLA",
    venue: "PISTA MPAL. DE PERAMOLA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000837660_peramola_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "15195",
    fcfClubCode: "15195",
    name: "SANSUR ACD A",
    shortName: "SANSUR ACD",
    city: "ESPANYA INDUSTRIAL",
    venue: "PAVELLÓ MPAL. ESPANYA INDUSTRIAL",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001117653_Screenshot_20250725_100230_Google_2.jpg",
    disciplines: ["19308236"]
  },
  {
    id: "54201910",
    fcfClubCode: "54201910",
    name: "FUTSAL TARRAGONA B",
    shortName: "FUTSAL TARRAGONA",
    city: "PAVELLÓ CLUB GIMNÀSTIC TARRAGONA",
    venue: "PAVELLÓ CLUB GIMNÀSTIC TARRAGONA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178306_3437_FS_TarragonaB.png",
    disciplines: ["19308236"]
  },
  {
    id: "3388",
    fcfClubCode: "3388",
    name: "EL PLA DE SANTA MARIA CEF A",
    shortName: "EL PLA DE SANTA MARIA CEF",
    city: "EL PLA DE SANTA MARÍA",
    venue: "PAVELLÓ MPAL. EL PLA DE SANTA MARÍA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001019189_Escut_CEF_El_Pla_de_Santa_Maria.png",
    disciplines: ["19308236"]
  },
  {
    id: "40858354",
    fcfClubCode: "40858354",
    name: "STORM CLUB FUTBOL SALA  A",
    shortName: "STORM CLUB FUTBOL SALA",
    city: "PAVELLÓ COL·LEGI SALESIANS DE SANT BOI LLOBREGAT",
    venue: "PAVELLÓ COL·LEGI SALESIANS DE SANT BOI LLOBREGAT",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001030379_15786_200.png",
    disciplines: ["19308236"]
  },
  {
    id: "9861",
    fcfClubCode: "9861",
    name: "PALAMOS, C.F.S. A",
    shortName: "PALAMOS, C.F.S.",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188112_9861_PALAMOS_B.png",
    disciplines: ["19308236"]
  },
  {
    id: "16101",
    fcfClubCode: "16101",
    name: "PORQUERES CLUB,F.S. VERMELL A",
    shortName: "PORQUERES CLUB,F.S. VERMELL",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651471_cfsporqueres_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "15537",
    fcfClubCode: "15537",
    name: "SANT JOAN  CLUB AT. A",
    shortName: "SANT JOAN  CLUB AT.",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000003771_50512_309496568719_1234949_n.png",
    disciplines: ["19308236"]
  },
  {
    id: "50553656",
    fcfClubCode: "50553656",
    name: "SERLAM11 DIEREMA CFS  A",
    shortName: "SERLAM11 DIEREMA CFS",
    city: "ALHEÑA",
    venue: "PAVELLÓ MPAL. ALHEÑA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001234359_serlam.JPG",
    disciplines: ["19308236","24694879"]
  },
  {
    id: "28763843",
    fcfClubCode: "28763843",
    name: "ROQUETES FUTSAL A",
    shortName: "ROQUETES FUTSAL",
    city: "MIGUEL MECA TORRES",
    venue: "PAVELLÓ MPAL. MIGUEL MECA TORRES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000671126_roquetesfs_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "44829867",
    fcfClubCode: "44829867",
    name: "SALLENT C. AT. ESPORTIU  A",
    shortName: "SALLENT C. AT. ESPORTIU",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178385_6626_SallentB.png",
    disciplines: ["19308236"]
  },
  {
    id: "58575333",
    fcfClubCode: "58575333",
    name: "FUTSALEVENTS REUS B",
    shortName: "FUTSALEVENTS REUS",
    city: "PISTA IES ESCOLA PI DEL BURGAR",
    venue: "PISTA IES ESCOLA PI DEL BURGAR",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268529_reus.png",
    disciplines: ["19308236"]
  },
  {
    id: "18497688",
    fcfClubCode: "18497688",
    name: "CFS TORREDEMBARRA A",
    shortName: "CFS TORREDEMBARRA",
    city: "ELS CAUS",
    venue: "PAVELLÓ MPAL. ELS CAUS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485992_TORREDEMBARRA_C.F.S._copia.png",
    disciplines: ["19308236"]
  },
  {
    id: "15085",
    fcfClubCode: "15085",
    name: "GELIDA INDUSTRIAL FSC A",
    shortName: "GELIDA INDUSTRIAL FSC",
    city: "GELIDA",
    venue: "PAVELLÓ MPAL. DE GELIDA",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000741457_gelidafs_200x200.png",
    disciplines: ["19308236"]
  },
  {
    id: "18481967",
    fcfClubCode: "18481967",
    name: "FUTSI ATLÉTICO NAVALCARNERO",
    shortName: "FUTSI ATLÉTICO NAVALCARNERO",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000662406_futsi.png",
    disciplines: ["24694879"]
  },
  {
    id: "38960354",
    fcfClubCode: "38960354",
    name: "MELILLA CD TORREBLANCA",
    shortName: "MELILLA CD TORREBLANCA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000748656_TORREBLANCA.jpg",
    disciplines: ["24694879"]
  },
  {
    id: "19635681",
    fcfClubCode: "19635681",
    name: "POIO PESCAMAR",
    shortName: "POIO PESCAMAR",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489314_POIO_FS_copia.png",
    disciplines: ["24694879"]
  },
  {
    id: "47323067",
    fcfClubCode: "47323067",
    name: "FSF CASTRO BLOQUES CANDO",
    shortName: "FSF CASTRO BLOQUES CANDO",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000950531_00100_0001098065_escudo_nenas.jpg",
    disciplines: ["24694879"]
  },
  {
    id: "18481961",
    fcfClubCode: "18481961",
    name: "STV ROLDÁN",
    shortName: "STV ROLDÁN",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000748657_ROLDAN.jpg",
    disciplines: ["24694879"]
  },
  {
    id: "47323029",
    fcfClubCode: "47323029",
    name: "LBTL FUTSAL ALCANTARILLA",
    shortName: "LBTL FUTSAL ALCANTARILLA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000950529_AaulfSGTcVRz.60x60.jpg",
    disciplines: ["24694879"]
  },
  {
    id: "19635692",
    fcfClubCode: "19635692",
    name: "OURENSE ONTIME",
    shortName: "OURENSE ONTIME",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000748652_OURENSE.jpg",
    disciplines: ["24694879"]
  },
  {
    id: "18481966",
    fcfClubCode: "18481966",
    name: "MRB MÓSTOLES FSF",
    shortName: "MRB MÓSTOLES FSF",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489249_FSF_MOSTOLES_copia.png",
    disciplines: ["24694879"]
  },
  {
    id: "18481965",
    fcfClubCode: "18481965",
    name: "ARRIVA AD ALCORCON",
    shortName: "ARRIVA AD ALCORCON",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000488958_AD_ALCORCON_FSF_copia.png",
    disciplines: ["24694879"]
  },
  {
    id: "58722257",
    fcfClubCode: "58722257",
    name: "EL GAITERO RODILES FSF",
    shortName: "EL GAITERO RODILES FSF",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001242370_Escudo_RODILES.png",
    disciplines: ["24694879"]
  },
  {
    id: "58722396",
    fcfClubCode: "58722396",
    name: "ESTRELA FUTSAL",
    shortName: "ESTRELA FUTSAL",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001242376_ESCUDO_ESTRELA.png",
    disciplines: ["24694879"]
  },
  {
    id: "40671221",
    fcfClubCode: "40671221",
    name: "NUECES DE RONDA  ATLÉTICO TORCAL",
    shortName: "NUECES DE RONDA  ATLÉTICO TORCAL",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000817167_TORCAL.jpg",
    disciplines: ["24694879"]
  },
  {
    id: "55437453",
    fcfClubCode: "55437453",
    name: "AD CEUTA FC",
    shortName: "AD CEUTA FC",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001125635_png_clipart_ad_ceuta_escudo_logo_football_spanish_football_clubs_logos_thumbnail.png",
    disciplines: ["24694879"]
  },
  {
    id: "28967059",
    fcfClubCode: "28967059",
    name: "GUADALCACIN FSF",
    shortName: "GUADALCACIN FSF",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000436912_guadalcacin.png",
    disciplines: ["24694879"]
  },
  {
    id: "58722153",
    fcfClubCode: "58722153",
    name: "WANAPIX ALDELIS INTERSALA 10",
    shortName: "WANAPIX ALDELIS INTERSALA 10",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001242364_Escudo_WANAPIX",
    disciplines: ["24694879"]
  },
  {
    id: "51361941",
    fcfClubCode: "51361941",
    name: "ENTRERRIOS AUTOMATIZACIÓN",
    shortName: "ENTRERRIOS AUTOMATIZACIÓN",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001028517_ENTRERRIOS_ZARAGOZA__Colo_Colo_.png",
    disciplines: ["24694879"]
  },
  {
    id: "59524864",
    fcfClubCode: "59524864",
    name: "LA VILLA",
    shortName: "LA VILLA",
    city: "",
    venue: "",
    logoUrl: "",
    disciplines: ["24694879"]
  },
  {
    id: "51361971",
    fcfClubCode: "51361971",
    name: "CD SAN PABLO-EIVIS",
    shortName: "CD SAN PABLO-EIVIS",
    city: "",
    venue: "",
    logoUrl: "",
    disciplines: ["24694879"]
  },
  {
    id: "59524563",
    fcfClubCode: "59524563",
    name: "CD Deportivo Nou Turia FSF",
    shortName: "CD Deportivo Nou Turia FSF",
    city: "",
    venue: "",
    logoUrl: "",
    disciplines: ["24694879"]
  },
  {
    id: "59524438",
    fcfClubCode: "59524438",
    name: "CD Parque Col. SANTA ANA",
    shortName: "CD Parque Col. SANTA ANA",
    city: "",
    venue: "",
    logoUrl: "",
    disciplines: ["24694879"]
  },
  {
    id: "35078351",
    fcfClubCode: "35078351",
    name: "Grupo Reciclarte CESAR AUGUSTA",
    shortName: "Grupo Reciclarte CESAR AUGUSTA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000662331_CESAR_OK.jpg",
    disciplines: ["24694879"]
  },
  {
    id: "15620017",
    fcfClubCode: "15620017",
    name: "FEME CASTELLON CFS",
    shortName: "FEME CASTELLON CFS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000436916_castello.png",
    disciplines: ["24694879"]
  },
  {
    id: "2090",
    fcfClubCode: "2090",
    name: "SolarMon-Les Glòries 2014 CD LA CONCORDIA A",
    shortName: "SolarMon-Les Glòries 2014 CD LA CONCORDIA",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001186200_2090_CONCORDIA.png",
    disciplines: ["24694879"]
  },
  {
    id: "40589199",
    fcfClubCode: "40589199",
    name: "PALMASEC CFS A",
    shortName: "PALMASEC CFS",
    city: "PISTA COBERTA MPAL. TRES XEMENEIES",
    venue: "PISTA COBERTA MPAL. TRES XEMENEIES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820657_palmasec_200.png",
    disciplines: ["24694879"]
  },
  {
    id: "6054",
    fcfClubCode: "6054",
    name: "APA POBLE SEC CE A",
    shortName: "APA POBLE SEC CE",
    city: "PISTA COBERTA MPAL. TRES XEMENEIES",
    venue: "PISTA COBERTA MPAL. TRES XEMENEIES",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001170981_escut_apa_net.png",
    disciplines: ["24694879"]
  },
  {
    id: "16818",
    fcfClubCode: "16818",
    name: "BORGES, FS A",
    shortName: "BORGES, FS",
    city: "",
    venue: "",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0000662144_borgesfs_200x200.png",
    disciplines: ["24694879"]
  },
  {
    id: "51164630",
    fcfClubCode: "51164630",
    name: "FUTSAL GANDESA A",
    shortName: "FUTSAL GANDESA",
    city: "JOSEP VIDAL LLUÍS",
    venue: "PAVELLÓ MPAL. JOSEP VIDAL LLUÍS",
    logoUrl: "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188104_16181_FS_GANDESA_B.png",
    disciplines: ["24694879"]
  }
];

export const FCF_CATALAN_CLUBS_DIRECTORY: FCFTeamAddressInfo[] = [
  ...FCF_ALL_CATALAN_CLUBS.map(club => ({
    name: club.name,
    venue: club.venue,
    streetAddress: club.streetAddress || '',
    city: club.city,
    postalCode: club.postalCode || '',
    category: club.disciplines?.includes('24694879') ? 'Sènior / Futbol Sala Femení' : 'Sènior / Futbol Sala',
    delegation: club.delegation,
    latitude: club.latitude || 41.5,
    longitude: club.longitude || 2.1,
    fcfClubId: club.fcfClubCode || club.id,
    source: 'federation' as const
  })),
  // Additional team variants
  { name: 'EFS Ripoll A', venue: 'Pavelló Municipal de l\'Avellaneda', streetAddress: 'Ronda Mas d\'en Bosch, s/n (Ctra. C-26, km 193,5)', city: 'Ripoll', category: 'Sènior', delegation: 'Girona', postalCode: '17500', latitude: 42.20665, longitude: 2.20125, fcfClubId: '15788', source: 'federation' },
  { name: 'EFS Ripoll B', venue: 'Pavelló Municipal de l\'Avellaneda', streetAddress: 'Ronda Mas d\'en Bosch, s/n (Ctra. C-26, km 193,5)', city: 'Ripoll', category: 'Cadet', delegation: 'Girona', postalCode: '17500', latitude: 42.20665, longitude: 2.20125, fcfClubId: '15788', source: 'federation' },
  { name: 'EFS Ripoll Femení', venue: 'Pavelló Municipal de l\'Avellaneda', streetAddress: 'Ronda Mas d\'en Bosch, s/n (Ctra. C-26, km 193,5)', city: 'Ripoll', category: 'Sènior Femení', delegation: 'Girona', postalCode: '17500', latitude: 42.20665, longitude: 2.20125, fcfClubId: '15788', source: 'federation' },
  { name: 'EFS Ripoll Cadet', venue: 'Pavelló Municipal de l\'Avellaneda', streetAddress: 'Ronda Mas d\'en Bosch, s/n (Ctra. C-26, km 193,5)', city: 'Ripoll', category: 'Cadet', delegation: 'Girona', postalCode: '17500', latitude: 42.20665, longitude: 2.20125, fcfClubId: '15788', source: 'federation' },
  { name: 'EFS Ripoll Cadet A', venue: 'Pavelló Municipal de l\'Avellaneda', streetAddress: 'Ronda Mas d\'en Bosch, s/n (Ctra. C-26, km 193,5)', city: 'Ripoll', category: 'Cadet', delegation: 'Girona', postalCode: '17500', latitude: 42.20665, longitude: 2.20125, fcfClubId: '15788', source: 'federation' },
  { name: 'EFS Ripoll Infantil', venue: 'Pavelló Municipal de l\'Avellaneda', streetAddress: 'Ronda Mas d\'en Bosch, s/n (Ctra. C-26, km 193,5)', city: 'Ripoll', category: 'Infantil', delegation: 'Girona', postalCode: '17500', latitude: 42.20665, longitude: 2.20125, fcfClubId: '15788', source: 'federation' },
  { name: 'EFS Ripoll Infantil A', venue: 'Pavelló Municipal de l\'Avellaneda', streetAddress: 'Ronda Mas d\'en Bosch, s/n (Ctra. C-26, km 193,5)', city: 'Ripoll', category: 'Infantil', delegation: 'Girona', postalCode: '17500', latitude: 42.20665, longitude: 2.20125, fcfClubId: '15788', source: 'federation' },
  { name: 'EFS Ripoll Aleví', venue: 'Pavelló Municipal de l\'Avellaneda', streetAddress: 'Ronda Mas d\'en Bosch, s/n (Ctra. C-26, km 193,5)', city: 'Ripoll', category: 'Aleví', delegation: 'Girona', postalCode: '17500', latitude: 42.20665, longitude: 2.20125, fcfClubId: '15788', source: 'federation' },
  { name: 'EFS Ripoll Aleví A', venue: 'Pavelló Municipal de l\'Avellaneda', streetAddress: 'Ronda Mas d\'en Bosch, s/n (Ctra. C-26, km 193,5)', city: 'Ripoll', category: 'Aleví', delegation: 'Girona', postalCode: '17500', latitude: 42.20665, longitude: 2.20125, fcfClubId: '15788', source: 'federation' },
  { name: 'EFS Ripoll Benjamí', venue: 'Pavelló Municipal de l\'Avellaneda', streetAddress: 'Ronda Mas d\'en Bosch, s/n (Ctra. C-26, km 193,5)', city: 'Ripoll', category: 'Benjamí', delegation: 'Girona', postalCode: '17500', latitude: 42.20665, longitude: 2.20125, fcfClubId: '15788', source: 'federation' },
  { name: 'EFS Ripoll Benjamí A', venue: 'Pavelló Municipal de l\'Avellaneda', streetAddress: 'Ronda Mas d\'en Bosch, s/n (Ctra. C-26, km 193,5)', city: 'Ripoll', category: 'Benjamí', delegation: 'Girona', postalCode: '17500', latitude: 42.20665, longitude: 2.20125, fcfClubId: '15788', source: 'federation' },
  { name: 'FS Ripoll Base', venue: 'Pavelló Municipal de l\'Avellaneda', streetAddress: 'Ronda Mas d\'en Bosch, s/n (Ctra. C-26, km 193,5)', city: 'Ripoll', category: 'Cadet', delegation: 'Girona', postalCode: '17500', latitude: 42.20665, longitude: 2.20125, source: 'federation' },
  { name: 'Pavelló de l\'Avellaneda', venue: 'Pavelló Municipal de l\'Avellaneda', streetAddress: 'Ronda Mas d\'en Bosch, s/n (Ctra. C-26, km 193,5)', city: 'Ripoll', category: 'Pabellón Polideportivo', delegation: 'Girona', postalCode: '17500', latitude: 42.20665, longitude: 2.20125, fcfClubId: '15788', source: 'federation' },
  { name: 'Pavelló Municipal de Campdevànol', venue: 'Pavelló Municipal de Campdevànol', streetAddress: 'Carrer de la Creu, s/n', city: 'Campdevànol', category: 'Pabellón Polideportivo', delegation: 'Girona', latitude: 42.2241, longitude: 2.1678, source: 'federation' },
  { name: 'Pavelló Municipal Sant Joan de les Abadesses', venue: 'Pavelló Municipal de Sant Joan de les Abadesses', streetAddress: 'Carrer de Berenguer de Palou, s/n', city: 'Sant Joan de les Abadesses', category: 'Pabellón Polideportivo', delegation: 'Girona', latitude: 42.2341, longitude: 2.2856, source: 'federation' }
];

export const FCF_SEASONS = [
  { label: 'Temporada 2026-2027 (Actual)', id: '22', seasonYear: '2026-2027' },
  { label: 'Temporada 2025-2026', id: '21', seasonYear: '2025-2026' },
  { label: 'Temporada 2024-2025', id: '20', seasonYear: '2024-2025' },
  { label: 'Temporada 2023-2024', id: '19', seasonYear: '2023-2024' },
  { label: 'Temporada 2022-2023', id: '18', seasonYear: '2022-2023' }
];

export const KNOWN_FCF_SHIELDS: Record<string, string> = {
  "daytona cat a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190071_16877_Ciclista_A.png",
  "daytona cat": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190071_16877_Ciclista_A.png",
  "cfs fusteria durany balaguer vedruna a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "fusteria durany balaguer vedruna": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "tremp c f sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188089_16914_TREMP_CFS.B.png",
  "tremp   sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188089_16914_TREMP_CFS.B.png",
  "maials f s a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000687595_maialsfs_200x200.png",
  "maials  s": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000687595_maialsfs_200x200.png",
  "ponent futsal alcarras a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000889706_ponentfsalqasr_200.png",
  "ponent  alcarras": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000889706_ponentfsalqasr_200.png",
  "efs balaguer comtat d urgell a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484920_ESCOLA_DE_FUTBOL_SALA_COMTAT_D_URGELL.jpeg_copia.png",
  "balaguer comtat  urgell": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816442_efs_balaguer_200.png",
  "maristes montserrat lleida ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000063310_ESCUT_CLUB_ESPORTIU_MARISTES_MONTSERRAT_LLEIDA.png",
  "maristes montserrat lleida": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000063310_ESCUT_CLUB_ESPORTIU_MARISTES_MONTSERRAT_LLEIDA.png",
  "fs solsona tony s pizza a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213553_Escut.png",
  "reyco burela fs": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000885360_BUREALA.png",
  "reyco burela": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000885360_BUREALA.png",
  "mrb fs mostoles": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001132853_mostoles.png",
  "mrb  mostoles": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001132853_mostoles.png",
  "zamb cfs pinatar cerramientos abatibles": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001132952_zambu.png",
  "zamb  pinatar cerramientos abatibles": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001132952_zambu.png",
  "castrez futsal suris matar c e a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "castrez  suris matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "sala 5 martorell mcd grup a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000009069_escudo_futbol_sala_5_pequeno.png",
  "sala 5 martorell mcd grup": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000009069_escudo_futbol_sala_5_pequeno.png",
  "gasifred atl tico ibiza": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000827353_images.jpg",
  "uni n frica ceuti": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661679_africa_ceuti.png",
  "xerez toyota nimauto": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001322624_XEREZ_FUTSAL.jpg",
  "family cash alzira fs": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661613_ALZIRA_FS.png",
  "family cash alzira": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661613_ALZIRA_FS.png",
  "entrerrios automatizaci n": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001028517_ENTRERRIOS_ZARAGOZA__Colo_Colo_.png",
  "bar a atl tic b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000614269_FCB200.png",
  "bar  atl tic": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000614269_FCB200.png",
  "cd melistar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489288_MELILLA_FS_copia.png",
  "cd legan s fs": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000889515_leganes_100.png",
  "cd legan s": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000889515_leganes_100.png",
  "elpozo ciudad de murcia": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489120_ELPOZO_CIUDAD_DE_MURCIA_copia.png",
  "avanza ja n para so interior": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001132852_avanza_jaen.png",
  "rapid santa coloma fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000886981_rapidsantacoloma_200.png",
  "rapid santa coloma": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000886981_rapidsantacoloma_200.png",
  "cfs les gl ries aesa a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000281982_1270726_1385433651690962_456132171_o.png",
  "les gl ries aesa": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000281982_1270726_1385433651690962_456132171_o.png",
  "atl tic catal fs aliza energy a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000291022_AT_CATALA_logo200x200-page-001.png",
  "atl tic catal  aliza energy": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000291022_AT_CATALA_logo200x200-page-001.png",
  "autoescoles rolan badalona futsal iris b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188122_15339_FUTSAL_IRIS_D.png",
  "autoescoles rolan badalona  iris": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188122_15339_FUTSAL_IRIS_D.png",
  "futsal arenys de mar a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190045_16131_FUTSAL_Arenys_C.png",
  "arenys de mar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190045_16131_FUTSAL_Arenys_C.png",
  "cfs ciutat de matar b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268563_mataro.PNG",
  "ciutat de matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268563_mataro.PNG",
  "ae badalones pinturas corbacho a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484804_BADALONES_ASSOCIACIo_ESPORTIVA.jpeg_copia.png",
  "badalones pinturas corbacho": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484804_BADALONES_ASSOCIACIo_ESPORTIVA.jpeg_copia.png",
  "hummel alella fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000284408_escut.png",
  "hummel alella": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000284408_escut.png",
  "grupo ar seguridad fortaleza a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000892071_fortaleza_200.png",
  "grupo ar seguridad fortaleza": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000892071_fortaleza_200.png",
  "futsal la guarida matar c e c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "la guarida matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "aluminis gonzalez futsal pineda b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188245_16427_PINEDA.png",
  "aluminis gonzalez  pineda": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188245_16427_PINEDA.png",
  "ce santa coloma futsal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485966_SANTA_COLOMA_FUTSAL_copia.png",
  "santa coloma": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485966_SANTA_COLOMA_FUTSAL_copia.png",
  "mimar canet fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000294361_004canet.png",
  "mimar canet": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000655580_escudo-4302.jpg",
  "escola pia mataro fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963506_00100_0000958311_Escut.png",
  "cfs premi de dalt a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000000248_cfs_premiadedalt_escudo_SIN_FONDO.png",
  "premi de dalt": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000000248_cfs_premiadedalt_escudo_SIN_FONDO.png",
  "rapid santa coloma fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000886981_rapidsantacoloma_200.png",
  "futsal rosario central b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651422_rosariocentral_200x200.png",
  "rosario central": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651422_rosariocentral_200x200.png",
  "cfs arenys de munt b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001047000_Logo_CFSADM__1_.png",
  "arenys de munt": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001047000_Logo_CFSADM__1_.png",
  "bufala cf a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000894175_bufalacf_200.png",
  "bufala cf": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000894175_bufalacf_200.png",
  "futsal monta esa cf a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000584781_montanesa_200x200.png",
  "monta esa cf": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000584781_montanesa_200x200.png",
  "cfs la union c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188107_9811_LA_UNION_B.png",
  "la union": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188107_9811_LA_UNION_B.png",
  "cfs les gl ries 2014 b aesa b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000281982_1270726_1385433651690962_456132171_o.png",
  "les gl ries 2014  aesa": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000281982_1270726_1385433651690962_456132171_o.png",
  "sant joan de vilassar fs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001229747_SANTJVILA.png",
  "sant joan de vilassar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001229747_SANTJVILA.png",
  "cet10 b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000096073_1_1402483146_LOGO-CET10.png",
  "cet10": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000155433_logo_cet_10.jpg",
  "santa coloma futsal b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485966_SANTA_COLOMA_FUTSAL_copia.png",
  "racing llavaneres cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971691_1696799239858.png",
  "maristes sant joan club esportiu a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654183_escudo_sant_joan_JPEG.jpg",
  "futsal masnou ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000878607_masnoufutsal_200.png",
  "lainco esportiu rubi fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000065941_escudo_para_federacion.png",
  "lainco esportiu rubi": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651116_escudo_para_federacion.JPG",
  "catgas energia a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001107680_24.png",
  "catgas energia": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001107680_24.png",
  "bar a a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000614269_FCB200.png",
  "vall de tenes cf sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000684889_fsvalldetenes_200x200.png",
  "vall de tenes cf sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000684889_fsvalldetenes_200x200.png",
  "sant just fs bcn new logistics a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000002716_nuevo escudo2.png",
  "sant just  bcn new logistics": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000002716_nuevo escudo2.png",
  "osteoprat irve futsal vicenti a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816148_castellet_200.png",
  "osteoprat irve  vicenti": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816148_castellet_200.png",
  "gav lr team fs m ster a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000617763_lopezroca_200x200.png",
  "gav lr team  m ster": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001277224_lopez.png",
  "montcada fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000861974_montcadafs_200.png",
  "montcada": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000861974_montcadafs_200.png",
  "sant joan despi cfs autentik s a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661624_stjoandespicfs_200x200.png",
  "sant joan despi  autentik s": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661624_stjoandespicfs_200x200.png",
  "vallirana ae a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000095698_ESCUT_VALLIRANA.png",
  "vallirana": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000095698_ESCUT_VALLIRANA.png",
  "aecs legends a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000035089_ESCUDO_AECS_grande.png",
  "aecs legends": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000035089_ESCUDO_AECS_grande.png",
  "futsal matar club esp a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "matar  esp": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "cornella cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000936799_15176_cornellacfs_200x200.png",
  "cornella": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000936799_15176_cornellacfs_200x200.png",
  "alhe a club esp a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661366_alhena_200x200.png",
  "conos abrera futsal club a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000949755_15816_Club_Conos_Abrera_Futsal_200x200.png",
  "sant joan de vilassar fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001229747_SANTJVILA.png",
  "futsal 54 matar ce b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "54 matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "cfs la union a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188107_9811_LA_UNION_B.png",
  "montsant cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000577613_montsant_200x200.png",
  "montsant": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000577613_montsant_200x200.png",
  "fs castellar a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484852_CASTELLAR_FUTBOL_SALA.jpeg_copia.png",
  "castellar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484852_CASTELLAR_FUTBOL_SALA.jpeg_copia.png",
  "pura brasa ae r pineda futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188136_15674_PINEDA_B.png",
  "pura brasa  r pineda futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188136_15674_PINEDA_B.png",
  "cefs manlleu a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653585_manlleufs_200x200.png",
  "cefs manlleu": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653585_manlleufs_200x200.png",
  "arrels ae fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001025624_AE_FS_ARRELS__1_.png",
  "arrels": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001025624_AE_FS_ARRELS__1_.png",
  "cfs arenys de munt a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001047000_Logo_CFSADM__1_.png",
  "cn caldes fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000813059_9817_Caldes_200.png",
  "cn caldes": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000813059_9817_Caldes_200.png",
  "everest prosperitat a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000670081_prospe9barrisfs_200x200.png",
  "everest prosperitat": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000670081_prospe9barrisfs_200x200.png",
  "efs palafolls a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000833583_sanluispalafolls_200.png",
  "palafolls": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000833583_sanluispalafolls_200.png",
  "olimpic floresta a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268546_floresta.png",
  "olimpic floresta": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268546_floresta.png",
  "escola pia sabadell ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484938_ESCOLA_PIA_SABADELL,_C.E._copia.png",
  "escola pia sabadell": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484938_ESCOLA_PIA_SABADELL,_C.E._copia.png",
  "sant quirze valles ae f sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000886887_stquirzefs_200.png",
  "descans": "https://www.fcf.cat/img/escutbase.png",
  "maristes montserrat lleida a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000063310_ESCUT_CLUB_ESPORTIU_MARISTES_MONTSERRAT_LLEIDA.png",
  "cfs corbins a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188275_15657_CORBINS_FS_B.png",
  "corbins": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188275_15657_CORBINS_FS_B.png",
  "c f s t rrega a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001028403_LOGO_CFS_TARREGA_NOU_SENSE_FONDO.png",
  "s t rrega": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001028403_LOGO_CFS_TARREGA_NOU_SENSE_FONDO.png",
  "alcoletge club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000033249_LOGO_CFSALCOLETGE.png",
  "alcoletge  futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000033249_LOGO_CFSALCOLETGE.png",
  "cfs autoescola pallars balaguer vedruna a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "autoescola pallars balaguer vedruna": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "col legi episcopal mare de deu de l academia a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000460652_Episcopal.png",
  "col legi episcopal mare de deu de l academia": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000460652_Episcopal.png",
  "fs solsona autoescola driving a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213553_Escut.png",
  "lloret esportiu 2012 club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png",
  "lloret esportiu 2012  futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png",
  "santa susanna futsal club a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000830132_ss_futsal_200.png",
  "santa susanna": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000830132_ss_futsal_200.png",
  "guixols futsal 2014 c e a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001052442_GUIXOL.png",
  "guixols  2014": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001052442_GUIXOL.png",
  "tossa u at a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268524_tossa.png",
  "tossa u at": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268524_tossa.png",
  "blanesport 83 fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001069481_blaness.png",
  "blanesport 83": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001069481_blaness.png",
  "efs palafolls b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000833583_sanluispalafolls_200.png",
  "rayo ma anet futsal c e a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000895520_macanetfutsal_200.png",
  "futsal riudarenes club a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188242_16208_FUTSAL_RIUDARENES_B.png",
  "cfs palau solit i plegamans 2007 a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000799374_palausolitacfs_200x200.png",
  "palau solit i plegamans 2007": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000799374_palausolitacfs_200x200.png",
  "rayo santa coloma cfs la union b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188107_9811_LA_UNION_B.png",
  "rayo santa coloma  la union": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188107_9811_LA_UNION_B.png",
  "futsal rosario central a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651422_rosariocentral_200x200.png",
  "pura brasa racing pineda a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000646619_ESCUT_RACING-1.jpg",
  "pura brasa racing pineda": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000646614_ESCUT_RACING-1.jpg",
  "montseny cecd a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485473_MONTSENY,_C.E.CD_copia.png",
  "montseny cecd": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485473_MONTSENY,_C.E.CD_copia.png",
  "casp ae a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000895518_jesuitescasp_200.png",
  "casp": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000895518_jesuitescasp_200.png",
  "alzina assoc esp a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963496_00100_0000949986_Escudo_Alzina.png",
  "alzina assoc esp": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963496_00100_0000949986_Escudo_Alzina.png",
  "sant joan de vilassar fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001229747_SANTJVILA.png",
  "play futsal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001307832_play.jpg",
  "play": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001307832_play.jpg",
  "cet 10 fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000096073_1_1402483146_LOGO-CET10.png",
  "cet 10": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000155433_logo_cet_10.jpg",
  "club esportiu vincit proven alenc a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653367_vincit_200x200.png",
  "esportiu vincit proven alenc": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653367_vincit_200x200.png",
  "sporting montmelo cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820659_smontmelo_200.png",
  "montmelo": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820659_smontmelo_200.png",
  "orrius futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190031_15495_Orrius_B.png",
  "orrius futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190031_15495_Orrius_B.png",
  "fs uni n llagostense a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000817459_llagostense_200.png",
  "atl tic sant cebri fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001176363_1473_Sant_Cebri_.png",
  "atl tic sant cebri": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001176363_1473_Sant_Cebri_.png",
  "f s ath club tordera b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000576102_tordera-parc-200x200.png",
  "s ath  tordera": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000576102_tordera-parc-200x200.png",
  "reformas cadali dosrius fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190047_15361_Dosrius_E.png",
  "reformas cadali dosrius": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190047_15361_Dosrius_E.png",
  "santvicent club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574715_fssantvicenti_200x200.png",
  "santvicent  futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574715_fssantvicenti_200x200.png",
  "vilamajor cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188148_15407_VILAMAJOR_B.png",
  "vilamajor": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188148_15407_VILAMAJOR_B.png",
  "desetex cefs ciutat de granollers b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188150_15514_FS_CIUTAT_GRANOLLERS_C.png",
  "desetex cefs ciutat de granollers": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188150_15514_FS_CIUTAT_GRANOLLERS_C.png",
  "ae futsal tiana b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188053_15765_5_TIANA_AE_B.png",
  "tiana": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188053_15765_5_TIANA_AE_B.png",
  "cardedeu fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000958720_7125_CardedeuFS_200.png",
  "cardedeu": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000958720_7125_CardedeuFS_200.png",
  "cfs arenys de munt c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001047000_Logo_CFSADM__1_.png",
  "montornes futbol sala ae b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188170_19196_MONTORNES_B.png",
  "montornes futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188170_19196_MONTORNES_B.png",
  "vall de tenes cfs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000684889_fsvalldetenes_200x200.png",
  "vall de tenes": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000684889_fsvalldetenes_200x200.png",
  "magic premia cf sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001310892_prem.png",
  "magic premia cf sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001310892_prem.png",
  "fs sant celoni llinars b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000906979_ESCUDO_LLINARS__1_.png",
  "sant celoni llinars": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000906979_ESCUDO_LLINARS__1_.png",
  "balneari a caldetes 1818 aecmuntany a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188161_16194_CAL_MUNTANYA_B.png",
  "escola pia mataro fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963506_00100_0000958311_Escut.png",
  "can xam pa futsal pineda a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188245_16427_PINEDA.png",
  "can xam pa  pineda": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188245_16427_PINEDA.png",
  "holcim cfs montcada a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000861974_montcadafs_200.png",
  "holcim  montcada": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000861974_montcadafs_200.png",
  "blanesport 83 f s a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001069481_blaness.png",
  "blanesport 83  s": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001069481_blaness.png",
  "grups arrahona nou escorial fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001229748_ARRAHONA.jpg",
  "grups arrahona nou escorial": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001229748_ARRAHONA.jpg",
  "efs sant juli de ramis a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png",
  "sant juli de ramis": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png",
  "parets fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756520_paretsfs_200x200.png",
  "parets": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756520_paretsfs_200x200.png",
  "sport sala sta perpetua m skdeportes a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001239327_SALAPERPET.jpg",
  "sport sala sta perpetua m skdeportes": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001239327_SALAPERPET.jpg",
  "cardedeu fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000958720_7125_CardedeuFS_200.png",
  "cfs castellter ol a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188142_15606_CASTELLTER_OL_B.png",
  "castellter ol": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188142_15606_CASTELLTER_OL_B.png",
  "escola pia sabadell ce b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484938_ESCOLA_PIA_SABADELL,_C.E._copia.png",
  "spall cfs ciutat de matar a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268563_mataro.PNG",
  "spall  ciutat de matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268563_mataro.PNG",
  "cerdanyola valles fc a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000741456_cerdanyolafc_200x200.png",
  "cerdanyola valles fc": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000741456_cerdanyolafc_200x200.png",
  "inter esportiu malgrat sils cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001010371_Escut_Inter_Esportiu_Malgrat_Color.png",
  "inter esportiu malgrat sils": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001010371_Escut_Inter_Esportiu_Malgrat_Color.png",
  "montornes futbol sala ae a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188170_19196_MONTORNES_B.png",
  "illes balears palma futsal": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000284217_manacor.png",
  "illes balears palma": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000284217_manacor.png",
  "jaen paraiso interior fs": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489263_JAEN_PARAISO_INTERIOR_FS_copia.png",
  "jaen paraiso interior": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489263_JAEN_PARAISO_INTERIOR_FS_copia.png",
  "elpozo murcia costa calida": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489121_ELPOZO_CIUDAD_DE_MURCIA_copia.png",
  "o parrulo ferrol fs": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489300_O_PARRULO_FERROL_copia.png",
  "o parrulo ferrol": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489300_O_PARRULO_FERROL_copia.png",
  "servigroup pe iscola": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489307_PEnISCOLA_REHALBMEDIC_copia.png",
  "quesos el hidalgo manzanares fs": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489287_MANZANARES_FS_copia.png",
  "quesos el hidalgo manzanares": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489287_MANZANARES_FS_copia.png",
  "inter jp financial": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001242137_Escudo_INTER_JP_FINANCIAL.png",
  "sur seeds el ejido fs": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001242129_Escudo_SUR_SEEDS_EL_EJIDO_FS.png",
  "sur seeds el ejido": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001242129_Escudo_SUR_SEEDS_EL_EJIDO_FS.png",
  "noia portus apostoli": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489298_NOIA_PORTUS_APOSTOLI_FS.jpeg_copia.png",
  "jimbee cartagena costa calida": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489310_PLASTICOS_ROMERO_CARTAGENA_copia.png",
  "vi a albali valdepe as": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489244_FS_VALDEPEnAS_copia.png",
  "vi  albali valdepe as": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489244_FS_VALDEPEnAS_copia.png",
  "cordoba patrimonio de la humanidad": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489262_ITEA_CORDOBA_CF_FUTSAL_copia.png",
  "wanapix": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001242121_Escudo_WANAPIX",
  "ca osasuna magna": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000488971_C.A_OSASUNA_MAGNA_copia.png",
  "enfaf construccions modernes andorra a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000436883_enfaf.png",
  "enfaf construccions modernes andorra": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000436883_enfaf.png",
  "f s castelldefels xbuyer a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "s castelldefels xbuyer": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "marcaropa eixample a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756515_cfseixample_200x200.png",
  "marcaropa eixample": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756515_cfseixample_200x200.png",
  "futsal vilomara a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188133_15719_VILOMARA_B.png",
  "vilomara": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188133_15719_VILOMARA_B.png",
  "frederic mistral fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651400_fmistral_200x200.png",
  "frederic mistral": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651400_fmistral_200x200.png",
  "salou cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000044798_ESCUDO_CSFS_trazado.png",
  "salou": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000044798_ESCUDO_CSFS_trazado.png",
  "futsal athletic vilatorrada a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000315979_ESCUDO_TOP.png",
  "athletic vilatorrada": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000652108_ESCUDO_TOP.jpg",
  "fs sant sadurni intecpro a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921830_15408_San_Sadurni_FS_200.png",
  "sant sadurni intecpro": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921830_15408_San_Sadurni_FS_200.png",
  "tecnovit alforja fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000010528_logo1.png",
  "tecnovit alforja": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000010528_logo1.png",
  "mestrans fs montbui a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000264652_73630_166514223374053_1351038_n.png",
  "mestrans  montbui": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000264652_73630_166514223374053_1351038_n.png",
  "esparreguera cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000000133_escut_nou.png",
  "esparreguera": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000000133_escut_nou.png",
  "cerezo futsal lleida a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000703201_lleidafutsal_200x200.png",
  "cerezo  lleida": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000703201_lleidafutsal_200x200.png",
  "cn caldes fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000813059_9817_Caldes_200.png",
  "unio fs mollet b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000885217_uniofsmollet_200.png",
  "gelida industrial fsc a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000741457_gelidafs_200x200.png",
  "la garriga club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001160285_LOGO1.png",
  "fs llinars sant celoni a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000906979_ESCUDO_LLINARS__1_.png",
  "vall de tenes cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000684889_fsvalldetenes_200x200.png",
  "inter sentmenat club esp b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001021756_Escut_Inter_Sentmenat.png",
  "cfs castellter ol b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188142_15606_CASTELLTER_OL_B.png",
  "fs uni n llagostense b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000817459_llagostense_200.png",
  "sant feliu de codines cf sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967661_sfcfs.png",
  "carnicerias manel cefs ciutat de granollers a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188150_15514_FS_CIUTAT_GRANOLLERS_C.png",
  "base montcada club futbol b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000830734_base_montcada_200.png",
  "penya bar a barbera del valles a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485542_PENYA_BARcA_BARBERA_DEL_VALLES_copia.png",
  "parets fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756520_paretsfs_200x200.png",
  "barri can calet cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001228088_calet.jpg",
  "barri can calet": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001228088_calet.jpg",
  "inter sentmenat club esp a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001021756_Escut_Inter_Sentmenat.png",
  "inter sentmenat  esp": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001021756_Escut_Inter_Sentmenat.png",
  "unio fs mollet a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000885217_uniofsmollet_200.png",
  "unio  mollet": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000885217_uniofsmollet_200.png",
  "polinya fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188118_15178_POLINYA_C.png",
  "polinya": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188118_15178_POLINYA_C.png",
  "fs castellar b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484852_CASTELLAR_FUTBOL_SALA.jpeg_copia.png",
  "vic club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001317976_vicsal.jpg",
  "vic  futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001317976_vicsal.jpg",
  "f nix futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001117656_escudo__1_.png",
  "nix futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001117656_escudo__1_.png",
  "egara futsal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661326_egarafs_200x200.png",
  "egara": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661326_egarafs_200x200.png",
  "lainco esportiu rubi fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000065941_escudo_para_federacion.png",
  "sport sala santa perpetua one bar group b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001239327_SALAPERPET.jpg",
  "sport sala santa perpetua one bar group": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001239327_SALAPERPET.jpg",
  "futsal centelles ae a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190067_16164_FS_Centelles_A.png",
  "centelles": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190067_16164_FS_Centelles_A.png",
  "viladrau fc a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000281194_escut.png",
  "viladrau fc": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000281194_escut.png",
  "dr s matadepera club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000292422_escut_blanc.png",
  "penya verdaguer assoc esp a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188176_16204_PENYA_VERDAGUER_B.png",
  "illes balears palma futsal b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001121275_30.png",
  "catgas energia b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001026396_Industrias_Sta_Coloma.png",
  "l hospitalet bellsport a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001228086_bellesport.png",
  "l hospitalet bellsport": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001228086_bellesport.png",
  "col santo angel ccr baixsud de castelldefels a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001382870_CCRBAIXSUD.jpg",
  "col santo angel ccr baixsud de castelldefels": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001382870_CCRBAIXSUD.jpg",
  "cd sporting la nucia": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001296249_La_Nuc_a.png",
  "cd  la nucia": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001296249_La_Nuc_a.png",
  "sant joan despi cfs cumsa a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661624_stjoandespicfs_200x200.png",
  "sant joan despi  cumsa": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661624_stjoandespicfs_200x200.png",
  "covisa manresa fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000648791_manresafs_200x200.png",
  "covisa manresa": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000648791_manresafs_200x200.png",
  "nunsys el pilar a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001121271_bl1662020285219.png",
  "nunsys el pilar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001121271_bl1662020285219.png",
  "cfs futsal ibi juypal hogar a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001121268_499957578_1274798591315637_6407724465213598434_n.jpg",
  "ibi juypal hogar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001121268_499957578_1274798591315637_6407724465213598434_n.jpg",
  "canet fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000655581_escudo-4302.jpg",
  "canet": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000655580_escudo-4302.jpg",
  "natacio sabadell a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651448_nataciosabadell_200x200.png",
  "natacio sabadell": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651448_nataciosabadell_200x200.png",
  "les corts esportiu futsal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921827_15503_Les_Corts_Esp_Futsal_200.png",
  "les corts esportiu": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921827_15503_Les_Corts_Esp_Futsal_200.png",
  "fs picassent": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816196_descargar__1_.jpg",
  "picassent": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816196_descargar__1_.jpg",
  "ye faky fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816192_CD_CONTESTANO_YE_FAKY.png",
  "ye faky": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816192_CD_CONTESTANO_YE_FAKY.png",
  "ripollet fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188110_9842_RIPOLLET_C.png",
  "ripollet": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188110_9842_RIPOLLET_C.png",
  "ce revodur barri riera a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000591830_riera_200x200.png",
  "atletic la seu d urgell club a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820664_ac_laseu_200.png",
  "fs solsona guix s fibra a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213553_Escut.png",
  "cfs autoescola urgell linyola a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "autoescola urgell linyola": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "nopale energia cfs pardinyes a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001025829_futbol_sala_pardinyes_sense_fx_rast.png",
  "nopale energia  pardinyes": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001025829_futbol_sala_pardinyes_sense_fx_rast.png",
  "anglesola c f sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000956144_15741_ANGLESOLACF_SALA_200.png",
  "anglesola   sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000956144_15741_ANGLESOLACF_SALA_200.png",
  "cal sargaire almacelles a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000791499_almacellescfs_200x200.png",
  "futsal bin far litera meat a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000949753_15820_Associacion_DEportiva_Verdinegra_200x200.png",
  "atl tic la seu cad a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820664_ac_laseu_200.png",
  "fs solsona west side a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213553_Escut.png",
  "palau d anglesola futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820683_fs_anglesola_200.png",
  "quart club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000808749_fsquart_200x200.png",
  "quart  futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000808749_fsquart_200x200.png",
  "jovent de mollet club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000753530_joventmollet_200x200.png",
  "jovent de mollet  futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000753530_joventmollet_200x200.png",
  "palol de revardit sant julia de ramis f s b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png",
  "palol de revardit sant julia de ramis  s": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png",
  "escola f sala cass de la selva a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001312709_cassa.jpg",
  "escola  sala cass de la selva": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001312709_cassa.jpg",
  "futsal montgr c f a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000892044_futsalmontgri_200.png",
  "roses futsal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001111943_roses.png",
  "cadaques club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001031498_16186_200.png",
  "begur club esportiu futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000895532_cefsbegur_200.png",
  "cfs cerdanyola 2006 a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000012194_ESCUDO1jpg.png",
  "cerdanyola 2006": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000012194_ESCUDO1jpg.png",
  "ae xarxa horta a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654604_xarxa_200x200.png",
  "xarxa horta": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654604_xarxa_200x200.png",
  "sant cugat fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000977127_Escut_Sant_cugat_45_anys_2023_Negre.png",
  "sant cugat": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000977127_Escut_Sant_cugat_45_anys_2023_Negre.png",
  "marcaropa eixample b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756515_cfseixample_200x200.png",
  "rmsi sports tremedal fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000192369_escut_tremedal.png",
  "rmsi sports tremedal": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000192369_escut_tremedal.png",
  "jako aee ins montserrat a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000012225_ESCUT AE IESMONTSERRAT.png",
  "jako aee ins montserrat": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000380784_Escut_AEEINSM1.jpg",
  "ce dms a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000002377_dms.png",
  "thau ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001113640_THAU_BARCELONA_REDUCCIONS__1_.png",
  "thau": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001113640_THAU_BARCELONA_REDUCCIONS__1_.png",
  "gr cia futbol sala club b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000656023_graciafs_200x200.png",
  "gr cia futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000656023_graciafs_200x200.png",
  "futsal sants les corts ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000813609_15775_SLC_200.png",
  "sants les corts": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000813609_15775_SLC_200.png",
  "physeo clinic futsal terrassa les saveurs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000581198_terrassa_200x200.png",
  "sant quirze valles ae f sala b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000886887_stquirzefs_200.png",
  "savall club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000817458_savall_200.png",
  "ce maristes rubi a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967676_00100_0000945801_CLB_1617_LGS_Club_Transparent.png",
  "bar los cuesta a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188116_15022_LOS_CUESTA_D.png",
  "cfs premi de dalt b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000000248_cfs_premiadedalt_escudo_SIN_FONDO.png",
  "ae badalones pinturas corbacho b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484804_BADALONES_ASSOCIACIo_ESPORTIVA.jpeg_copia.png",
  "hummel alella fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000284408_escut.png",
  "futsal galzeran martorelles b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001231040_FOST.png",
  "barri can calet cfs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001228088_calet.jpg",
  "futsal masnou ce b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000878607_masnoufutsal_200.png",
  "cfs la union d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188107_9811_LA_UNION_B.png",
  "teia futbol cinc a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000005886_TF5.jpg",
  "a e futsal tiana a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188053_15765_5_TIANA_AE_B.png",
  "premia de mar cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000034829_ESCUDO.png",
  "bufala cf b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000894175_bufalacf_200.png",
  "fortaleza associacio esportiva b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000892071_fortaleza_200.png",
  "rapid santa coloma fs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000886981_rapidsantacoloma_200.png",
  "gr cia futbol sala club a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000656023_graciafs_200x200.png",
  "molins 99 cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000595390_molins_200x200.png",
  "molins 99": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000595390_molins_200x200.png",
  "les corts esportiu futsal b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921827_15503_Les_Corts_Esp_Futsal_200.png",
  "sizen badalona futsal iris a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188122_15339_FUTSAL_IRIS_D.png",
  "sizen badalona  iris": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188122_15339_FUTSAL_IRIS_D.png",
  "sd espanyol a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001113642_logo_CEJMSG.jpg",
  "sd espanyol": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001113642_logo_CEJMSG.jpg",
  "babi futsal monistrol a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484978_FUTSAL_MONISTROL_2016_ASSOC.ESP._copia.png",
  "babi  monistrol": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484978_FUTSAL_MONISTROL_2016_ASSOC.ESP._copia.png",
  "fundaci terrassa fc 1906 a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000988633_TERRASSAFCnou.png",
  "fundaci terrassa fc 1906": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000988633_TERRASSAFCnou.png",
  "acci sant marti assoc cc a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000005012_Accio 2009-2010.png",
  "acci sant marti assoc cc": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000006893_ACCIO.jpg",
  "ribera digital futsal vicent castellbell a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001028171_logo_futsal_vicenti.png",
  "ribera digital  vicent castellbell": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001028171_logo_futsal_vicenti.png",
  "thotsala futbol sala sant adria besos a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001283310_thot.jpg",
  "thotsala futbol sala sant adria besos": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001283310_thot.jpg",
  "alhe a club esportiu a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661366_alhena_200x200.png",
  "fs prat advantis a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000663932_fsprat_200x200.png",
  "penya esplugues ae a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000662686_penyaesplugues_200x200.png",
  "boscosants fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971685_bsb.jpg",
  "sant gervasi fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000897885_fssantgervasi_200.png",
  "sant gervasi": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000897885_fssantgervasi_200.png",
  "olimpic floresta b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268546_floresta.png",
  "grups arrahona nou escorialfs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001229748_ARRAHONA.jpg",
  "grups arrahona nou escorialfs": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001229748_ARRAHONA.jpg",
  "sant cugat fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967672_00100_0000944890_IMG_20230612_WA0000.jpg",
  "frederic mistral fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651400_fmistral_200x200.png",
  "egara futsal b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661326_egarafs_200x200.png",
  "safa anosda sabadell cfs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001058281_00100_0001058119_safa.png",
  "safa anosda sabadell": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001058281_00100_0001058119_safa.png",
  "sabadell femeni fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000773375_sabadellfemfs_200x200.png",
  "sabadell femeni": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000773375_sabadellfemfs_200x200.png",
  "escola pia sabadell ce c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484938_ESCOLA_PIA_SABADELL,_C.E._copia.png",
  "franciscans sabadell ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000696622_franciscanssbd_200x200.png",
  "franciscans sabadell": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000696622_franciscanssbd_200x200.png",
  "ae can llong a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000895533_aecampllong_200.png",
  "ce uni 10 terrassa a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651355_u10terrassa_200x200.png",
  "fractals fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000872426_fractalsfs_200.png",
  "el atico fsc attrium b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190093_15772_El_ATico_B.png",
  "base montcada club de futbol a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000830734_base_montcada_200.png",
  "everest prosperitat b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000670081_prospe9barrisfs_200x200.png",
  "montsant cfs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000577613_montsant_200x200.png",
  "safa anosda sabadell cf a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001058281_00100_0001058119_safa.png",
  "play futsal b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001307832_play.jpg",
  "arrels ae fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001025624_AE_FS_ARRELS__1_.png",
  "cfs montcada b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000861974_montcadafs_200.png",
  "quimet horta futsal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963340_15615_Horta_Futsal_200.png",
  "natacio sabadell b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651448_nataciosabadell_200x200.png",
  "ripollet fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188110_9842_RIPOLLET_C.png",
  "jesu tes el clot club esportiu a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001127609_Logo_Club_Clot__11_.png",
  "cerro club deportivo a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001163139_CerroPNG2.png",
  "el atico fsc attic serveis immobiliaris a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190093_15772_El_ATico_B.png",
  "marina pou futbol sala ad a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000913925_15797_marinapoufutbolsalaad_200.png",
  "ilerdagua cfs pardinyes a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001025829_futbol_sala_pardinyes_sense_fx_rast.png",
  "ilerdagua  pardinyes": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001025829_futbol_sala_pardinyes_sense_fx_rast.png",
  "sumsertech almacelles a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963466_16912_Almancelles_FS_200.png",
  "sumsertech almacelles": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963466_16912_Almancelles_FS_200.png",
  "quatre camins fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213551_Subjecte.png",
  "quatre camins": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213551_Subjecte.png",
  "cefs manlleu b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653585_manlleufs_200x200.png",
  "penya blaugrana montmelo a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000058589_escudo.png",
  "penya blaugrana montmelo": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000058589_escudo.png",
  "cfs palau solita i plegamans 2007 b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000799374_palausolitacfs_200x200.png",
  "palau solita i plegamans 2007": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000799374_palausolitacfs_200x200.png",
  "futsal centelles assoc e b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190067_16164_FS_Centelles_A.png",
  "centelles assoc": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190067_16164_FS_Centelles_A.png",
  "riudeperes cf at a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000012252_Escut Riudeperes.png",
  "riudeperes cf at": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000012252_Escut Riudeperes.png",
  "calldetenes cf a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654683_calldetenes_200x200.png",
  "calldetenes cf": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654683_calldetenes_200x200.png",
  "lli a de vall club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001240266_escudo2027.png",
  "lli  de vall  futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001240266_escudo2027.png",
  "cfs castellter ol c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188142_15606_CASTELLTER_OL_B.png",
  "vall de tenes cf sala b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000684889_fsvalldetenes_200x200.png",
  "la garriga club futbol sala b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001160285_LOGO1.png",
  "la garriga  futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001160285_LOGO1.png",
  "pla de llobregat aj a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001141601_ESCUDO_PLA_JAVI.png",
  "pla de llobregat aj": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001141601_ESCUDO_PLA_JAVI.png",
  "flexicel cfs sant boi a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000740549_cfssantboi_200x200.png",
  "flexicel  sant boi": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000740549_cfssantboi_200x200.png",
  "aecs l hospitalet a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000035089_ESCUDO_AECS_grande.png",
  "aecs l hospitalet": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000035089_ESCUDO_AECS_grande.png",
  "magic sants futsal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000608901_magic_200x200.png",
  "magic sants": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000608901_magic_200x200.png",
  "piera fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485547_PIERA,_F.S._copia.png",
  "piera": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485547_PIERA,_F.S._copia.png",
  "bar cafeter a piquito unio futbol sala martorell a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000677087_pmfsmartorell_200x200.png",
  "bar cafeter  piquito unio futbol sala martorell": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000677087_pmfsmartorell_200x200.png",
  "ce futsal cervello tapia chacon dental a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000458778_cervello.png",
  "cervello tapia chacon dental": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000458778_cervello.png",
  "celler sant miquel d ol a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001001270_escut_hd.png",
  "celler sant miquel  ol": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001001270_escut_hd.png",
  "futsal vilomara b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188133_15719_VILOMARA_B.png",
  "ae les botigues de sitges a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000674587_lesbotigues_200x200.png",
  "les botigues de sitges": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000674587_lesbotigues_200x200.png",
  "fs castelldefels tibu ron b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "castelldefels tibu ron": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "cfs nutricor linyola a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "nutricor linyola": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "amposta fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000277068_escudo_fondo_blanco.png",
  "amposta": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000277068_escudo_fondo_blanco.png",
  "priorat nord a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000936802_6489_priorat_nord_cf_200x200.png",
  "priorat nord": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000936802_6489_priorat_nord_cf_200x200.png",
  "escola futb sala cervera a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001051802_ppp.png",
  "escola futb sala cervera": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001051802_ppp.png",
  "fs vinyols grup arb a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001041122_ESCUT_BO.png",
  "vinyols grup arb": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001041122_ESCUT_BO.png",
  "cipte alcanar fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188078_16948_LES_CASES_B.png",
  "cipte alcanar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188078_16948_LES_CASES_B.png",
  "futsal valls a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000665031_futsalvalls_200x200.png",
  "valls": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000665031_futsalvalls_200x200.png",
  "cefs fonollosa a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001050509_FONOLLOSA.png",
  "huracans transpais la selva a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000795442_huracans_200x200.png",
  "penya blaugrana de folgueroles associacio a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001227197_folgueroles.png",
  "fc santa eulalia a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188153_16190_RAYOD.png",
  "sant feliu de codines cfs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967661_sfcfs.png",
  "ce sala tr3s gav talleres siauto a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574918_tr3s-gava_200x200.png",
  "penya esplugues ae b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000662686_penyaesplugues_200x200.png",
  "can cuyas a d f s a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661677_cancuyas_200x200.png",
  "can cuyas    s": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661677_cancuyas_200x200.png",
  "cfs cerdanyola 2006 b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000012194_ESCUDO1jpg.png",
  "futsal polaris fort pienc a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653772_polaris_200x200.png",
  "polaris fort pienc": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653772_polaris_200x200.png",
  "acci sant marti assoc cc b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000005012_Accio 2009-2010.png",
  "club esportiu vincit proven alenc b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653367_vincit_200x200.png",
  "cerdanyola valles fc b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000741456_cerdanyolafc_200x200.png",
  "cubelles club futbol sala b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000823219_cfsc_200.png",
  "cubelles  futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000823219_cfsc_200.png",
  "carmelo sunlife fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963519_00100_0000962124_IMG_3663.png",
  "carmelo sunlife": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963519_00100_0000962124_IMG_3663.png",
  "casp ae b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000895518_jesuitescasp_200.png",
  "poblenou futbol club a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967749_00100_0000958991_Escudo_4_tintas__1_.png",
  "poblenou futbol": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967749_00100_0000958991_Escudo_4_tintas__1_.png",
  "jesu tes gr cia col legi kostka ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001201747_unnamed2.png",
  "jesu tes gr cia col legi kostka": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001201747_unnamed2.png",
  "at genesis fs catalunya a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268550_missatgers.jpg",
  "at genesis  catalunya": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268550_missatgers.jpg",
  "padre damian sscc a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000899671_padredamian_200.png",
  "esportiu movida deportiva fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188056_15817_Esportiu_Movida_B.png",
  "nou de la rambla cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000155571_LOGO_2011.png",
  "nou de la rambla": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000155571_LOGO_2011.png",
  "montseny ce cd b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485473_MONTSENY,_C.E.CD_copia.png",
  "montseny  cd": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485473_MONTSENY,_C.E.CD_copia.png",
  "sant andreu ae a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000334967_AESA.png",
  "sant andreu": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000334967_AESA.png",
  "centre montserrat xavier 1904 ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000003210_escutCMX1904.png",
  "centre montserrat xavier 1904": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000003210_escutCMX1904.png",
  "joventut les corts a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000576097_joventut_les_corts_200x200.png",
  "joventut les corts": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000576097_joventut_les_corts_200x200.png",
  "rmsi sports tremedal fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000192369_escut_tremedal.png",
  "estel vallseca a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000137378_escuts.png",
  "estel vallseca": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000137378_escuts.png",
  "ce dms b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000002377_dms.png",
  "vito sport atl tic les corts futsal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001019194_ESCUDO_ALC.png",
  "vito sport atl tic les corts": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001019194_ESCUDO_ALC.png",
  "futsal polaris classic a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001232550_15276.png",
  "polaris classic": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001232550_15276.png",
  "ae xarxa horta b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654604_xarxa_200x200.png",
  "infant jes s club esportiu a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001176417_16198B.png",
  "infant jes s  esportiu": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001176417_16198B.png",
  "can clos futsal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001018253_ESCUDO_ESCOLA_CAN_CLOS.png",
  "futsal comtal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000952844_00100_0000951529_01_Futsal_Comtal_Main.png",
  "lloret c f s a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png",
  "lloret   s": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png",
  "inter esportiu malgrat cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001010371_Escut_Inter_Esportiu_Malgrat_Color.png",
  "inter esportiu malgrat": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001010371_Escut_Inter_Esportiu_Malgrat_Color.png",
  "riudellots ace a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000698805_riudellotsace_200x200.png",
  "riudellots ace": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000698805_riudellotsace_200x200.png",
  "vall llobrega cfs metre cubic a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000108404_ESCUT.png",
  "vall llobrega  metre cubic": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000108404_ESCUT.png",
  "vilafant club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000656812_vilafantfs_200x200.png",
  "vilafant  futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000656812_vilafantfs_200x200.png",
  "futbol sala caldes de malavella a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000648923_caldesfs_200x200.png",
  "futbol sala caldes de malavella": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000648923_caldesfs_200x200.png",
  "girona futsal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001026404_Escudo_Girona_Futsal__.png",
  "girona": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001026404_Escudo_Girona_Futsal__.png",
  "atl tic vidreres futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188091_16450_VIDRERES_B.png",
  "atl tic vidreres futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188091_16450_VIDRERES_B.png",
  "joves de vidreres cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000897911_jovesvidreres_200.png",
  "joves de vidreres": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000897911_jovesvidreres_200.png",
  "f s ath club tordera a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000576102_tordera-parc-200x200.png",
  "la cassola collbato fs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001201755_ESCUT_COLLABAT_2.png",
  "inter terrassa c a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001127591_IMG_20250730_WA0024.png",
  "sant joan club at a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000003771_50512_309496568719_1234949_n.png",
  "ce maristes rubi b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967676_00100_0000945801_CLB_1617_LGS_Club_Transparent.png",
  "esparreguera cfs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000000133_escut_nou.png",
  "pizzeria bud terence futsal terrassa les saveurs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000581198_terrassa_200x200.png",
  "ce uni 10 terrassa b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651355_u10terrassa_200x200.png",
  "egara futsal c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661326_egarafs_200x200.png",
  "dr s matadepera club futbol sala b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000292422_escut_blanc.png",
  "savall club futbol sala b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000817458_savall_200.png",
  "oar gr cia sabadell a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178358_6468_OarB.png",
  "penya blaugrana sant esteve sesrovires a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820675_pb_sesrovires_200.png",
  "f nix futbol sala c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001117656_escudo__1_.png",
  "soem cfs vilanova a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001111945_vnt.png",
  "magic sants futsal b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000608901_magic_200x200.png",
  "cubelles club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000823219_cfsc_200.png",
  "sant just fs jd grupo textil sl a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000002716_nuevo escudo2.png",
  "cfs sant climent a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485620_SANT_CLIMENT_2001,F.S._copia.png",
  "tecla futsal club esportiu a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001025631_ESCUT_TECLA_FUTSAL2.png",
  "penya barc collblanc sants ae a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000094725_Escudo3_1.png",
  "cfs sitges pizzeria la farina a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001312706_chiches.jpg",
  "col santo angel ccr baixsud de gav a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001382869_CCRBAIXSUD.jpg",
  "santuari iberic cfs sant boi b b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000740549_cfssantboi_200x200.png",
  "l hospitalet bellsport b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001228086_bellesport.png",
  "gav l pez roca academy a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001270581_gavafs.png",
  "ce athletic torre roja a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000823560_at_torreroja_200.png",
  "aecs l hospitalet b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000035089_ESCUDO_AECS_grande.png",
  "sant gregori almog vers club a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000956509_15758_SantGregoriAlmogaversClub_200.png",
  "fontcoberta club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000897905_cfsfontcoberta_200.png",
  "escola futbol sala ripoll club a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png",
  "fs hostalriquenc a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000895535_hostalriccfs_200.png",
  "gava lopez roca academy b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001270581_gavafs.png",
  "gava lopez roca academy": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001270581_gavafs.png",
  "cornella cfs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000936799_15176_cornellacfs_200x200.png",
  "sd espanyol b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001111952_SDE_removebg_preview.png",
  "ce athletic torre roja b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000823560_at_torreroja_200.png",
  "athletic torre roja": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000823560_at_torreroja_200.png",
  "p rec san feliu llobregat a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001223476_RECREATIVA.png",
  "p rec san feliu llobregat": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001223476_RECREATIVA.png",
  "futsal sants les corts ce b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000813609_15775_SLC_200.png",
  "begues bcn associaci esportiva a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188277_15684_BEGUES.png",
  "begues bcn associaci esportiva": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188277_15684_BEGUES.png",
  "at sitges a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001352783_IMG_20260818_WA0004_1_.jpg",
  "at sitges": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001352783_IMG_20260818_WA0004_1_.jpg",
  "futsal montpedros club a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000212407_IMG-20150604-WA0009.png",
  "fs sant vicen dels horts a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484931_ESCOLA_FUTBOL_SALA_JORDI_TORRAS_SANT_VICENc_copia.png",
  "fs prat advantis b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000663932_fsprat_200x200.png",
  "ce revodur barri riera b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000591830_riera_200x200.png",
  "boscosants fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971685_bsb.jpg",
  "alhe a club esportiu b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661366_alhena_200x200.png",
  "escola futbol sala vilanova del cam a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000821628_ef_vilanova_200.png",
  "fs sant sadurni intecpro b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921830_15408_San_Sadurni_FS_200.png",
  "sant andreu de la barca cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816277_standreu_200.png",
  "esparreguera cfs pbk b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000000133_escut_nou.png",
  "gironella futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188233_16183_GIRONELLA_C.png",
  "escola daina isard ass esport b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816425_daina_200.png",
  "futsal galzeran sant fost a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001231040_FOST.png",
  "tancaments d 180 alumini alugom sl fs montbui b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000264652_73630_166514223374053_1351038_n.png",
  "joves vilob a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000622741_jvilovi_200x200.png",
  "moia assoc esp futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188051_15751_MOIA_FS_B.png",
  "aek sant cugat a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000664705_aekstcugat_200x200.png",
  "futsal athletic vilatorrada b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000315979_ESCUDO_TOP.png",
  "penya blaugrana de castellol a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820649_pcastelloli_200.png",
  "cfs agramunt torrons vicens a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000262877_escut_CFS_AGRAMUNT.png",
  "cerezo futsal lleida b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000703201_lleidafutsal_200x200.png",
  "la sentiu o c a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820685_oc_lasentiu_200.png",
  "lindis golmes a e a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000282023_logoAEG.png",
  "bellcaire f s a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484814_BELLCAIRE_F.S..jpeg_copia.png",
  "bar de maials fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000687595_maialsfs_200x200.png",
  "cfs teixid associats balaguer vedruna a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "efs balaguer comtat d urgell b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484920_ESCOLA_DE_FUTBOL_SALA_COMTAT_D_URGELL.jpeg_copia.png",
  "ponent futsal alcarras b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000889706_ponentfsalqasr_200.png",
  "rajol d or llardecans a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001201753_LOGO_RAJOLI2.png",
  "bodegas somos fraga futsal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485171_KENSU-FRAGA_F.S._copia.png",
  "inter alcarr s carbonicas basilio a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001229745_ALCARRAS.png",
  "palleja fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000572488_pallejacfs_200x200.png",
  "palleja": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000572488_pallejacfs_200x200.png",
  "fs aiguafreda a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000853238_fsaiguafreda_200x200.png",
  "aiguafreda": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000853238_fsaiguafreda_200x200.png",
  "castellbisbal fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000664695_fscastellbisbal_200x200.png",
  "castellbisbal": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000664695_fscastellbisbal_200x200.png",
  "autos joan fs casserres a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001038060_CASSERRES.png",
  "autos joan  casserres": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001038060_CASSERRES.png",
  "la cassola collbato fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001201755_ESCUT_COLLABAT_2.png",
  "la cassola collbato": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001201755_ESCUT_COLLABAT_2.png",
  "molins 99 cfs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000595390_molins_200x200.png",
  "odena cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661336_cfsodena_200x200.png",
  "odena": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661336_cfsodena_200x200.png",
  "escola daina isard ass esport a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816425_daina_200.png",
  "escola daina isard ass esport": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816425_daina_200.png",
  "bellver ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000739335_fsbellver_200x200.png",
  "bellver": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000739335_fsbellver_200x200.png",
  "sant joan despi cfs autentik s b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661624_stjoandespicfs_200x200.png",
  "aee vedruna puigcerd a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484739_AEE_VEDRUNA_PUIGCERDa.png",
  "aee vedruna puigcerd": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484739_AEE_VEDRUNA_PUIGCERDa.png",
  "futsal corbera ae a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000951471_15819_Futsal_Corbera_Assoc_Esp_200x200.png",
  "torrelavit cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001191705_Escut.png",
  "aviny club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001222356_PHOTO_2026_05_18_10_39_11.jpg",
  "cerdanyola 2006 cfs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000012194_ESCUDO1jpg.png",
  "dr s matadepera club futbol sala c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000292422_escut_blanc.png",
  "f nix futbol sala b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001117656_escudo__1_.png",
  "sant cugat fs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000977127_Escut_Sant_cugat_45_anys_2023_Negre.png",
  "sant joan at club b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000003771_50512_309496568719_1234949_n.png",
  "grups arrahona nou escorial fs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001229748_ARRAHONA.jpg",
  "cerdanyola valles fc c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000741456_cerdanyolafc_200x200.png",
  "sant quirze valles ae fs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000886887_stquirzefs_200.png",
  "club escola de futbol can mir rubi a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967752_00100_0000952738_Logo_CEF_Can_Mir.jpg",
  "fractals fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000872426_fractalsfs_200.png",
  "el atico fsc c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190093_15772_El_ATico_B.png",
  "marina pou futbol sala ad b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000913925_15797_marinapoufutbolsalaad_200.png",
  "fs castellar c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484852_CASTELLAR_FUTBOL_SALA.jpeg_copia.png",
  "oar gr cia sabadell b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178358_6468_OarB.png",
  "salou cfs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000044798_ESCUDO_CSFS_trazado.png",
  "ce futsal tortosa servicios avicolas casals a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188139_15672_FUTSAL_TORTOSA_C.png",
  "tortosa servicios avicolas casals": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188139_15672_FUTSAL_TORTOSA_C.png",
  "mora d ebre cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000576654_mora_ebre_200x200.png",
  "mora  ebre": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000576654_mora_ebre_200x200.png",
  "tecnovit alforja fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000010528_logo1.png",
  "oh la la vila seca fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000166251_Vilaseca.png",
  "oh la la vila seca": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000166251_Vilaseca.png",
  "aula esport reus a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001106064_aula.PNG",
  "aula esport reus": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001106064_aula.PNG",
  "cfs riudecanyes a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000747582_riudecanyes_200x200.png",
  "riudecanyes": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000747582_riudecanyes_200x200.png",
  "castell d or vila rodona cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000808733_cfsvilarodona_200x200.png",
  "castell  or vila rodona": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000808733_cfsvilarodona_200x200.png",
  "l ampolla cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000045190_escut.png",
  "l ampolla": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000045190_escut.png",
  "cfs mediterrani josep casado assessors a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000814510_cambirlsM_200.png",
  "mediterrani josep casado assessors": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000814510_cambirlsM_200.png",
  "gimnastic tarragona a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000760745_nastic_200.png",
  "gimnastic tarragona": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000760745_nastic_200.png",
  "rapitenc cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963480_00100_0000943757_RAPITENC_ESCUT_.png",
  "rapitenc": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963480_00100_0000943757_RAPITENC_ESCUT_.png",
  "botarell fc a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000894174_botarellfc_200.png",
  "botarell fc": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000894174_botarellfc_200.png",
  "marbel futsal experience amposta a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000669181_expamposta_200x200.png",
  "cafeteros futsal club a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001313915_cafeteros__2_.jpg",
  "ae xarxa horta d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654604_xarxa_200x200.png",
  "cfs barcelona united a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001277227_united.png",
  "everest prosperitat c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000670081_prospe9barrisfs_200x200.png",
  "c e t 10 fs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000096073_1_1402483146_LOGO-CET10.png",
  "poblenou futbol club b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967749_00100_0000958991_Escudo_4_tintas__1_.png",
  "thotsala futbol sala sant adria besos b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001283310_thot.jpg",
  "sant andreu ae b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000334967_AESA.png",
  "f nix futbol sala d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001117656_escudo__1_.png",
  "gracia atletic club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001307822_graciaa.png",
  "mqp team a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188081_16200_MQP_TEAM_B.png",
  "acci sant marti assoc cc c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000005012_Accio 2009-2010.png",
  "lluis millet futsal vigia a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001226558_MILLET.png",
  "futsal rosario central c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651422_rosariocentral_200x200.png",
  "cfs les gl ries 2014 c aesa c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000281982_1270726_1385433651690962_456132171_o.png",
  "torres de segre club esportiu a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000582774_cet_200x200.png",
  "torres de segre  esportiu": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000582774_cet_200x200.png",
  "inter alcarr s grup gevadri b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001229745_ALCARRAS.png",
  "inter alcarr s grup gevadri": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001229745_ALCARRAS.png",
  "almenar futsal assoc esp a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268547_almenar.png",
  "almenar  assoc esp": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268547_almenar.png",
  "cfs ivars de noguera a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001381411_CF_Sala_IDN_HD.png",
  "ivars de noguera": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001381411_CF_Sala_IDN_HD.png",
  "futbol sala vinaixa a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190097_16161_Vinaixa_B.png",
  "cervi club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188196_16187_CERVIA_B.png",
  "alfarr s assoc acci a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188058_15818_ALFARRAS_AE_E.png",
  "arbeca cf sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000913926_arbeca200.png",
  "albelda futsal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001225685_ALBELDA.jpg",
  "jako aee ins montserrat c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000012225_ESCUT AE IESMONTSERRAT.png",
  "ath missatgers de la pau fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268550_missatgers.jpg",
  "jesu tes el clot club esportiu b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001127609_Logo_Club_Clot__11_.png",
  "can clos futsal c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001018253_ESCUDO_ESCOLA_CAN_CLOS.png",
  "futsal polaris fort pienc b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653772_polaris_200x200.png",
  "club esportiu vincit proven alenc c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653367_vincit_200x200.png",
  "icars atletic a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188063_16168_ICARS_AT_C.png",
  "forza barcelona football club a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001029134_fb.png",
  "poble nou at a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000310887_Logo_Facebook.fw.png",
  "magic sants futsal d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000608901_magic_200x200.png",
  "ipse el pilar ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000119218_IPSE_ok1.png",
  "europa ce b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000735880_europa_200x200.png",
  "boscosants fs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971685_bsb.jpg",
  "nova esquerra assoc esp a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967726_00100_0000965012_escut.png",
  "sansur acd a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001117653_Screenshot_20250725_100230_Google_2.jpg",
  "rossello c f a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178316_4078_RosselloB.png",
  "rossello": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178316_4078_RosselloB.png",
  "termens club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001283312_term.jpg",
  "termens  futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001283312_term.jpg",
  "miralcamp c d a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268536_miralc.png",
  "miralcamp": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268536_miralc.png",
  "futsal bell lloc preboca a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188102_16177_FUTSAL_BELL_LLOC_B.png",
  "ivars club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001053604_inva.png",
  "montoliu de lleida futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001025636_IMG_0919.png",
  "f s els alam s a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001026399_escut_fsalamus.png",
  "alfarras bar la taberna c e sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000004291_escudo.jpg",
  "futsal sidamon a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001031631_16178_200.png",
  "cfs sbi linyola b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "sbi linyola": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "bellaguarda club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000600301_bellaguarda_200x200.png",
  "bellaguarda  futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000600301_bellaguarda_200x200.png",
  "dogar almacelles b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963466_16912_Almancelles_FS_200.png",
  "dogar almacelles": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963466_16912_Almancelles_FS_200.png",
  "cfs cefer balaguer vedruna b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "cefer balaguer vedruna": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "escola futb sala cervera b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001051802_ppp.png",
  "efs balaguer comtat d urgell c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816442_efs_balaguer_200.png",
  "c f s t rrega b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001028403_LOGO_CFS_TARREGA_NOU_SENSE_FONDO.png",
  "torrente f sala b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485171_KENSU-FRAGA_F.S._copia.png",
  "torrente  sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485171_KENSU-FRAGA_F.S._copia.png",
  "palau d anglesola soluxions futbol sala b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820683_fs_anglesola_200.png",
  "fs solsona kebap house b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213553_Escut.png",
  "futsal bin far a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000949753_15820_Associacion_DEportiva_Verdinegra_200x200.png",
  "benavent cf sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190051_16158_Benavent_CFS_B.png",
  "vila sana futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000675420_vilasanafs_200x200.png",
  "cefs fonollosa b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001050509_FONOLLOSA.png",
  "futsalpax tarragona ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000936806_16939_futbolpax_tarragona_ce_200x200.png",
  "futsalpax tarragona": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000936806_16939_futbolpax_tarragona_ce_200x200.png",
  "puertas moreno cfs vendrell a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000665425_efsvendrell_200x200.png",
  "puertas moreno  vendrell": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000665425_efsvendrell_200x200.png",
  "cfs dertochip camarles a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001381466_15823_Dertochip.png",
  "dertochip camarles": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001381466_15823_Dertochip.png",
  "futbol sala flix a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484961_FLIX,_J.D._copia.png",
  "futbol sala flix": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484961_FLIX,_J.D._copia.png",
  "la pobla mafumet fundaci pef a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000158602_fppobla.png",
  "la pobla mafumet fundaci pef": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000267099_escudo_pobla.jpg",
  "fs tivissa a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485988_TIVISSA,_C.E._copia.png",
  "tivissa": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485988_TIVISSA,_C.E._copia.png",
  "fs montbrio ca a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000957768_15827_Club_Atletic_Montbrio_200.png",
  "montbrio ca": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000957768_15827_Club_Atletic_Montbrio_200.png",
  "futsal bot a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000005582_escut bot.png",
  "cfs reus a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000848895_cfsreus_200.png",
  "reus": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000848895_cfsreus_200.png",
  "cfs el catllar at a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000758937_elcatllarfs_200x200.png",
  "el catllar at": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000758937_elcatllarfs_200x200.png",
  "cfs vandell s a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000326746_escut_1.png",
  "vandell s": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000326746_escut_1.png",
  "cfs tremp a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188089_16914_TREMP_CFS.B.png",
  "fs solsona legends c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213553_Escut.png",
  "escola futb sala cervera c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001051802_ppp.png",
  "ponts club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188164_16189_PONTS_E.png",
  "cfs agramunt torrons vicens b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000262877_escut_CFS_AGRAMUNT.png",
  "cf sant guim a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000281565_ESCUT_SANT_GUIM_2016.png",
  "atletic la seu urban sport b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820664_ac_laseu_200.png",
  "ue peramola fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000837660_peramola_200.png",
  "castellfollit riubregos c f s a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001030373_15490_200.png",
  "futsal altafulla a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001029135_fsa.png",
  "pretensados arnal batea cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000663241_bateah_200x200.png",
  "cfs la presentaci reus a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000823218_lapresentacio_200.png",
  "montsant cfs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000577613_montsant_200x200.png",
  "sant gervasi fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000897885_fssantgervasi_200.png",
  "futsal dante 2019 ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000830134_futsal_dante_200.png",
  "magic sants futsal c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000608901_magic_200x200.png",
  "menendez y pelayo ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000676361_menendezpelayo_200x200.png",
  "ae xarxa horta avi c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654604_xarxa_200x200.png",
  "thau ce b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001113640_THAU_BARCELONA_REDUCCIONS__1_.png",
  "horta futsal club b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963340_15615_Horta_Futsal_200.png",
  "europa ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000735880_europa_200x200.png",
  "ce dms c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000002377_dms.png",
  "jako aee ins montserrat b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000012225_ESCUT AE IESMONTSERRAT.png",
  "padre damian sscc b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000899671_padredamian_200.png",
  "estel vallseca b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000137378_escuts.png",
  "bocaarte atl tic les corts futsal b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001019194_ESCUDO_ALC.png",
  "infant jes s club esportiu b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001176417_16198B.png",
  "cfs la pobla de montornes recasens a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000110439_LOGO_FUTBOL.png",
  "la pobla de montornes recasens": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000110439_LOGO_FUTBOL.png",
  "esport club sarralenc a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001026402_0.png",
  "esport  sarralenc": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001026402_0.png",
  "ce puigpelat a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963101_15822_CE_Puigpelat_200.png",
  "puigpelat": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963101_15822_CE_Puigpelat_200.png",
  "cfs el catllar at b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000758937_elcatllarfs_200x200.png",
  "platense calafell a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188146_15605_PLATENSE_B.png",
  "platense calafell": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188146_15605_PLATENSE_B.png",
  "el morell cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574645_elmorell_200x200.png",
  "el morell": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574645_elmorell_200x200.png",
  "vila rodona cfs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000808733_cfsvilarodona_200x200.png",
  "vila rodona": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000808733_cfsvilarodona_200x200.png",
  "futsal altafulla b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001029135_fsa.png",
  "inter la selva cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820650_zteam_200.png",
  "torredembarra futsal ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188238_16202_TORREDEMBARRA_B.png",
  "olimpic club pira ae a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178310_3439_PiraC.png",
  "magic sants futsal e": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000608901_magic_200x200.png",
  "penya esplugues assoc esp c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000662686_penyaesplugues_200x200.png",
  "reketepizza atl tic les corts futsal c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001019194_ESCUDO_ALC.png",
  "gav lr team fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001277224_lopez.png",
  "thau ce c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001113640_THAU_BARCELONA_REDUCCIONS__1_.png",
  "aecs l hospitalet c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000035089_ESCUDO_AECS_grande.png",
  "can clos futsal b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001018253_ESCUDO_ESCOLA_CAN_CLOS.png",
  "alhe a club esp c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661366_alhena_200x200.png",
  "pla de llobregat aj b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001141601_ESCUDO_PLA_JAVI.png",
  "storm club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001030379_15786_200.png",
  "fs prat advantis d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000663932_fsprat_200x200.png",
  "futsal sants les corts ce c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000813609_15775_SLC_200.png",
  "tecla futsal club esportiu b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001025631_ESCUT_TECLA_FUTSAL2.png",
  "l hospitalet bellsport c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001228086_bellesport.png",
  "castellvell del camp cf a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001232552_3316.jpg",
  "castellvell del camp cf": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001232552_3316.jpg",
  "aula esport reus b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001106064_aula.PNG",
  "maspujols ue a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000003202_maspu escut negre.png",
  "maspujols ue": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000003202_maspu escut negre.png",
  "futsalpax tarragona ce b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000936806_16939_futbolpax_tarragona_ce_200x200.png",
  "vila seca fs sub 23 b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000166251_Vilaseca.png",
  "vila seca  sub 23": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000166251_Vilaseca.png",
  "ce puigpelat b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963101_15822_CE_Puigpelat_200.png",
  "priorat nord b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000936802_6489_priorat_nord_cf_200x200.png",
  "fs vinyols grup arb b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001041122_ESCUT_BO.png",
  "futsal montsant reus a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001381463_3443_Montsant02.png",
  "montsant reus": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001381463_3443_Montsant02.png",
  "l aleixar fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000823561_laleixar_200.png",
  "elisabeth de salou aee a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000275743_Logo_Elisabeth.jpg",
  "la presentaci reus b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000823218_lapresentacio_200.png",
  "vallirana ae b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000095698_ESCUT_VALLIRANA.png",
  "fs castelldefels tibu ron c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "cfs sant climent b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485620_SANT_CLIMENT_2001,F.S._copia.png",
  "sant climent": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485620_SANT_CLIMENT_2001,F.S._copia.png",
  "gamba futsal ccr baixsud de castelldefels b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001382870_CCRBAIXSUD.jpg",
  "gamba  ccr baixsud de castelldefels": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001382870_CCRBAIXSUD.jpg",
  "p rec san feliu llobregat b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001223476_RECREATIVA.png",
  "gav lr team fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001277224_lopez.png",
  "gav lr team": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001277224_lopez.png",
  "aecs hospitalet d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000035089_ESCUDO_AECS_grande.png",
  "aecs hospitalet": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000035089_ESCUDO_AECS_grande.png",
  "sant just fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000002716_nuevo escudo2.png",
  "sant just": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000002716_nuevo escudo2.png",
  "cfs vilanova c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001111945_vnt.png",
  "vilanova": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001111945_vnt.png",
  "cerro club deportivo b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001163139_CerroPNG2.png",
  "cerro  deportivo": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001163139_CerroPNG2.png",
  "ce sala tr3s gav b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574918_tr3s-gava_200x200.png",
  "futsal sant feliu a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820666_fs_santfeliu_200.png",
  "fs prat advantis c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000663932_fsprat_200x200.png",
  "can clos futsal d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001018253_ESCUDO_ESCOLA_CAN_CLOS.png",
  "porrera unio esportiva a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000010560_ESCUTcarnet.png",
  "porrera unio esportiva": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000010560_ESCUTcarnet.png",
  "fs riudoms a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001130292_escudo_fs_riudoms_2025.png",
  "riudoms": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001130292_escudo_fs_riudoms_2025.png",
  "riudecols ud a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000002944_Escut U. D. RIUDECOLS color.png",
  "riudecols ud": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000002944_Escut U. D. RIUDECOLS color.png",
  "mora nova je a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188076_joventut_esportiva_B.png",
  "mora nova je": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188076_joventut_esportiva_B.png",
  "la barberia batea cfs sub 23 b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000663241_bateah_200x200.png",
  "fs vilalba a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188179_16211_VILALBA_B.png",
  "masroig futsal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000826565_masroig_futsal_200.png",
  "benifallet cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001045282_Logo_en_verd_Mesa_de_trabajo_1.png",
  "els guiamets fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921829_15779_Els_Guiamets_FS_200.png",
  "inter rasquera a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000889718_interrasquera_200.png",
  "cap anes fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000019497_Escudo_CAPCANES_FS.png",
  "igualada city 2023 ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178405_6659_IgualadaB.png",
  "ikan sport castellgali fsc 2022 a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001222357_escut.png",
  "futsal monistrol 2016 ae b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484978_FUTSAL_MONISTROL_2016_ASSOC.ESP._copia.png",
  "la cassola collbato fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001201755_ESCUT_COLLABAT_2.png",
  "sauleda fc ol b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001001270_escut_hd.png",
  "futsal vilomara c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188133_15719_VILOMARA_B.png",
  "zorrito asociaci n deportiva a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001186259_6669_ZORRITO_C.png",
  "alt bergued ccr a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001223429_ALTBERGUEDA.png",
  "sallent c at esportiu a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178385_6626_SallentB.png",
  "abrera club esportiu grup corp a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000572537_abrerafs_200x200.png",
  "castellbell club futbol sala 2025 a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188236_16191_CASTELLBELL_B.png",
  "cefs santpedor a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000951479_15386_Santpedor_Futbol_Sala_200x200.png",
  "futsal athletic vilatorrada c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000652095_ESCUDO_TOP.jpg",
  "terradelles fc a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001270588_TERRADELLES.png",
  "aes la s nia stockplus a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000662159_lasenia_200x200.png",
  "aes la s nia stockplus": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000662159_lasenia_200x200.png",
  "cfs roquetes a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000003349_cfs roquetes.png",
  "roquetes": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000671126_roquetesfs_200x200.png",
  "laguna cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190029_16078_Laguna_B.png",
  "laguna": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190029_16078_Laguna_B.png",
  "miami multiesportiva a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178298_3390_Miamib.png",
  "miami multiesportiva": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178298_3390_Miamib.png",
  "amposta fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000277068_escudo_fondo_blanco.png",
  "cfs mediterrani pinturas luque sub 23 b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000814510_cambirlsM_200.png",
  "mediterrani pinturas luque sub 23": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000814510_cambirlsM_200.png",
  "rapitenc cfs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963480_00100_0000943757_RAPITENC_ESCUT_.png",
  "l ametlla de mar scer a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001009592_SCER_Escut.png",
  "l ametlla de mar scer": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001009592_SCER_Escut.png",
  "vilanova d escornalbou fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963107_15826_VilanovaDEsconalbou_200.png",
  "futsal roquetes a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001117659_IMG_20250729_WA0000.jpg",
  "afs deltebre a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001226385_AFSDELTEBRE.jpg",
  "cfs la s nia a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001113648_transparent_2.png",
  "ce athletic torre roja c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000823560_at_torreroja_200.png",
  "la torre claramunt ud a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574539_claramunt_200x200.png",
  "piera fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485547_PIERA,_F.S._copia.png",
  "ordal cp a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001043271_Escut_FS_Ordal.png",
  "ce sala tr3s gav c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574918_tr3s-gava_200x200.png",
  "futsal corbera assoc esp b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000951471_15819_Futsal_Corbera_Assoc_Esp_200x200.png",
  "mctravelmon capellades a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000687587_capelladescfs_200x200.png",
  "font rubi ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001127603_IMG_0306.png",
  "roquetes said kb futsal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000671126_roquetesfs_200x200.png",
  "cfs sitges b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001312706_chiches.jpg",
  "sant cugat aek b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000664705_aekstcugat_200x200.png",
  "at sitges b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001352783_IMG_20260818_WA0004_1_.jpg",
  "cfs vilanova b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001111945_vnt.png",
  "llevant de manacor ae": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000831213_manacorfs_100.png",
  "llevant de manacor": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000831213_manacorfs_100.png",
  "les corts ubae ae a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001194949_LOGO_50_COLOR.png",
  "les corts ubae": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001194949_LOGO_50_COLOR.png",
  "cfs palau athos lounge club a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000799374_palausolitacfs_200x200.png",
  "palau athos lounge": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000799374_palausolitacfs_200x200.png",
  "5 martorell club sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000009069_escudo_futbol_sala_5_pequeno.png",
  "5 martorell  sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000009069_escudo_futbol_sala_5_pequeno.png",
  "somriu fs ripollet a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188110_9842_RIPOLLET_C.png",
  "somriu  ripollet": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188110_9842_RIPOLLET_C.png",
  "futsal camo matar a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "camo matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "bar gost fs metalnox balear calvia": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000751090_unnamed.png",
  "bar gost  metalnox balear calvia": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000751090_unnamed.png",
  "rubi cefs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000065941_escudo_para_federacion.png",
  "futsal la forquilla matar c e d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "ae futsal tiana a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188053_15765_5_TIANA_AE_B.png",
  "gada integral cefs ciutat de granollers a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188150_15514_FS_CIUTAT_GRANOLLERS_C.png",
  "futsal masnou c e a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000878607_masnoufutsal_200.png",
  "atl tic catal fs aliza energy b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000291022_AT_CATALA_logo200x200-page-001.png",
  "feisdi canet fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000294361_004canet.png",
  "gruas dani futsal pineda fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188245_16427_PINEDA.png",
  "gruas dani  pineda": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188245_16427_PINEDA.png",
  "futsal gestoria luis matar c e c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "gestoria luis matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "sant quirze valles assoc esp f sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000886887_stquirzefs_200.png",
  "sport sala sta perpetua carns cuestas a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001239327_SALAPERPET.jpg",
  "sport sala sta perpetua carns cuestas": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001239327_SALAPERPET.jpg",
  "cfs palau solita i plegamans a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000799374_palausolitacfs_200x200.png",
  "palau solita i plegamans": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000799374_palausolitacfs_200x200.png",
  "oar gr cia sabadell": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178358_6468_OarB.png",
  "sant quirze valles ae fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000886887_stquirzefs_200.png",
  "premia de mar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000034829_ESCUDO.png",
  "dosrius maresme club futbol a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190047_15361_Dosrius_E.png",
  "dosrius maresme  futbol": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190047_15361_Dosrius_E.png",
  "futsal rehastet matar c e e": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "rehastet matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "pura brasa racing pineda b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000646609_ESCUT_RACING-1.jpg",
  "gruas dani futsal pineda a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188245_16427_PINEDA.png",
  "sant joan de vilassar fs d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001229747_SANTJVILA.png",
  "sport sala sta perpetua milar sabat a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001239327_SALAPERPET.jpg",
  "roquetes futsal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000671126_roquetesfs_200x200.png",
  "cfs palau solita i plegamans b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000799374_palausolitacfs_200x200.png",
  "covisa manresa f s b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000648791_manresafs_200x200.png",
  "covisa manresa  s": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000648791_manresafs_200x200.png",
  "autoescola natura canet fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000294361_004canet.png",
  "autoescola natura canet": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000655580_escudo-4302.jpg",
  "conaircon sant juli de ramis efs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png",
  "conaircon sant juli de ramis": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png",
  "efs palafollls b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000833583_sanluispalafolls_200.png",
  "palafollls": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000833583_sanluispalafolls_200.png",
  "cfs montcada a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000861974_montcadafs_200.png",
  "futsal double biere matar c e b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "double biere matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "les corts ubae ae b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001194949_LOGO_50_COLOR.png",
  "ae badalona futsal iris a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188122_15339_FUTSAL_IRIS_D.png",
  "badalona  iris": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188122_15339_FUTSAL_IRIS_D.png",
  "5 martorell club sala b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000009069_escudo_futbol_sala_5_pequeno.png",
  "3m servicio express futsal vicenti a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816148_castellet_200.png",
  "3m servicio express  vicenti": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816148_castellet_200.png",
  "sant joan despi cfs grocasa a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661624_stjoandespicfs_200x200.png",
  "sant joan despi  grocasa": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661624_stjoandespicfs_200x200.png",
  "fs olesa a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000582759_olesa_200x200.png",
  "olesa": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000582759_olesa_200x200.png",
  "covisa manresa fs a a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000648791_manresafs_200x200.png",
  "montero clinica dental unio futbol sala martorell a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000677087_pmfsmartorell_200x200.png",
  "montero clinica dental unio futbol sala martorell": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000677087_pmfsmartorell_200x200.png",
  "coret ae a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001066569_coret.png",
  "coret": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001066569_coret.png",
  "futsal suris matar c e a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "suris matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "penya esplugues assoc esp a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000662686_penyaesplugues_200x200.png",
  "rayo santa coloma cfs la union a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188107_9811_LA_UNION_B.png",
  "club gr cia futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000656023_graciafs_200x200.png",
  "badalona futsal iris a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188122_15339_FUTSAL_IRIS_D.png",
  "maristes sants les corts ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000149860_Logo_JPG.png",
  "maristes sants les corts": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000149860_Logo_JPG.png",
  "fs castelldefels faga b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "castelldefels faga": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "ripollet fs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188110_9842_RIPOLLET_C.png",
  "futsal ara fumet matar c e b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "ara fumet matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "badalona futsal iris b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188122_15339_FUTSAL_IRIS_D.png",
  "frankfurt ramos cfs sant boi a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000279808_1.png",
  "frankfurt ramos  sant boi": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000740549_cfssantboi_200x200.png",
  "cfs ciutat de matar a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268563_mataro.PNG",
  "aesa les glories b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000334967_AESA.png",
  "aesa les glories": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000334967_AESA.png",
  "ce santa coloma futsal b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485966_SANTA_COLOMA_FUTSAL_copia.png",
  "coret associacio esportiva a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001066569_coret.png",
  "coret associacio esportiva": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001066569_coret.png",
  "vincit proven alenc club esp c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653367_vincit_200x200.png",
  "vincit proven alenc  esp": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653367_vincit_200x200.png",
  "c e t 10 fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000096073_1_1402483146_LOGO-CET10.png",
  "t 10": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000155433_logo_cet_10.jpg",
  "montseny ce cd a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485473_MONTSENY,_C.E.CD_copia.png",
  "futsal iris badalona assoc esp b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188122_15339_FUTSAL_IRIS_D.png",
  "iris badalona assoc esp": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188122_15339_FUTSAL_IRIS_D.png",
  "club gr cia futbol sala b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000656023_graciafs_200x200.png",
  "horta futsal epteron fisioterapia a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963340_15615_Horta_Futsal_200.png",
  "horta  epteron fisioterapia": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963340_15615_Horta_Futsal_200.png",
  "club esportiu la salle gracia a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178372_La_SalleB.png",
  "esportiu la salle gracia": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178372_La_SalleB.png",
  "ces bosco rocafort b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190099_15801_Bosco.png",
  "ces bosco rocafort": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190099_15801_Bosco.png",
  "fs sant celoni juvenil a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000974978_Picsart_23_09_29_13_19_03_924.png",
  "sant celoni juvenil": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000974978_Picsart_23_09_29_13_19_03_924.png",
  "natacio sabadell d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651448_nataciosabadell_200x200.png",
  "sport sala santa perpetua los 4 puntos c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001239327_SALAPERPET.jpg",
  "sport sala santa perpetua los 4 puntos": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001239327_SALAPERPET.jpg",
  "palau solita i plegamans 2007 c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000799374_palausolitacfs_200x200.png",
  "manlleu 2015 futbol sala club esp b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653585_manlleufs_200x200.png",
  "manlleu 2015 futbol sala  esp": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653585_manlleufs_200x200.png",
  "escola pia sabadell ce d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484938_ESCOLA_PIA_SABADELL,_C.E._copia.png",
  "fractals f sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000872426_fractalsfs_200.png",
  "sant quirze valles ae fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000886887_stquirzefs_200.png",
  "fanonyx nail world fs montbui a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000264652_73630_166514223374053_1351038_n.png",
  "fanonyx nail world  montbui": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000264652_73630_166514223374053_1351038_n.png",
  "f s castelldefels jumarplay a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "s castelldefels jumarplay": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "marcaropa eixample c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756515_cfseixample_200x200.png",
  "les corts ubae a e c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001194949_LOGO_50_COLOR.png",
  "ces bosco rocafort a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190099_15801_Bosco.png",
  "fs sant celoni cadet a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000974978_Picsart_23_09_29_13_19_03_924.png",
  "cfs palau malpez manipulados y embalajes b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000799374_palausolitacfs_200x200.png",
  "futsal centelles assoc e a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190067_16164_FS_Centelles_A.png",
  "cefs ciutat de granollers a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188150_15514_FS_CIUTAT_GRANOLLERS_C.png",
  "aiguafreda cf sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000853238_fsaiguafreda_200x200.png",
  "tallers i autos anselm unio fs mollet b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000885217_uniofsmollet_200.png",
  "sport sala sta perpetua milar sabat b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001239327_SALAPERPET.jpg",
  "futsal dante 2019 ce b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000830134_futsal_dante_200.png",
  "safa anosda sabadell cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001058281_00100_0001058119_safa.png",
  "futsal terrassa les saveurs ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000581198_terrassa_200x200.png",
  "club esportiu la salle gracia b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178372_La_SalleB.png",
  "sant andreu ae d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000334967_AESA.png",
  "gr cia futbol sala club c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000656023_graciafs_200x200.png",
  "sant andreu de la barca": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816277_standreu_200.png",
  "covisa manresa fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000648791_manresafs_200x200.png",
  "fs castelldefels jumarplay a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "castelldefels jumarplay": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "fs montbui a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000264652_73630_166514223374053_1351038_n.png",
  "montbui": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000264652_73630_166514223374053_1351038_n.png",
  "cfs vilanova a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001111945_vnt.png",
  "les corts ubae ae c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001194949_LOGO_50_COLOR.png",
  "fs sant sadurni a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921830_15408_San_Sadurni_FS_200.png",
  "sant sadurni": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921830_15408_San_Sadurni_FS_200.png",
  "efs masquefa a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653359_masquefa_200x200.png",
  "penya esplugues assoc esp b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000662686_penyaesplugues_200x200.png",
  "cfs mediterrani cambrils javi torrente barbers a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000814510_cambirlsM_200.png",
  "mediterrani cambrils javi torrente barbers": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000814510_cambirlsM_200.png",
  "maristes montserrat lleida ce b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000063310_ESCUT_CLUB_ESPORTIU_MARISTES_MONTSERRAT_LLEIDA.png",
  "futsal experience amposta a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000669181_expamposta_200x200.png",
  "base montcada  de futbol": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000830734_base_montcada_200.png",
  "sport sala santa perpetua farmacia la creueta b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001239327_SALAPERPET.jpg",
  "sport sala santa perpetua farmacia la creueta": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001239327_SALAPERPET.jpg",
  "natacio sabadell c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651448_nataciosabadell_200x200.png",
  "cfs montcada c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000861974_montcadafs_200.png",
  "cerdanyola valles fc d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000741456_cerdanyolafc_200x200.png",
  "el atico fsc a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190093_15772_El_ATico_B.png",
  "sant quirze valles assoc esp f sala c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000886887_stquirzefs_200.png",
  "unio fs mollet c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000885217_uniofsmollet_200.png",
  "cn caldes fs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000813059_9817_Caldes_200.png",
  "franciscans sabadell ce b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000696622_franciscanssbd_200x200.png",
  "can cuyas ad fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661677_cancuyas_200x200.png",
  "can cuyas ad": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661677_cancuyas_200x200.png",
  "cardedeu fs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000958720_7125_CardedeuFS_200.png",
  "sport sala santa perpetua one bar group c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001239327_SALAPERPET.jpg",
  "sant quirze valles assoc esp f sala b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000886887_stquirzefs_200.png",
  "cet 10 fs artos sports club b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000096073_1_1402483146_LOGO-CET10.png",
  "acci sant marti a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000005012_Accio 2009-2010.png",
  "futsal colosseo matar c e c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "maristes ademar club esportiu a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000913906_alguaire_200.png",
  "badalona futsal iris c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188122_15339_FUTSAL_IRIS_D.png",
  "babar ae a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001222352_Log_Escut_BABAR_transp.png",
  "babar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001222352_Log_Escut_BABAR_transp.png",
  "sant andreu ae c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000334967_AESA.png",
  "lastuf hummel alella fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000284408_escut.png",
  "lastuf hummel alella": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000284408_escut.png",
  "fundaci terrassa fc 1906 b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000988633_TERRASSAFCnou.png",
  "fortaleza associacio esportiva a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000892071_fortaleza_200.png",
  "fortaleza associacio esportiva": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000892071_fortaleza_200.png",
  "dante 2019": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000830134_futsal_dante_200.png",
  "la cassola collbat fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001201755_ESCUT_COLLABAT_2.png",
  "la cassola collbat": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001201755_ESCUT_COLLABAT_2.png",
  "sant cugat f s a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000977127_Escut_Sant_cugat_45_anys_2023_Negre.png",
  "sant cugat  s": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000977127_Escut_Sant_cugat_45_anys_2023_Negre.png",
  "sant joan despi cfs autoescuela requena a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661624_stjoandespicfs_200x200.png",
  "sant joan despi  autoescuela requena": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661624_stjoandespicfs_200x200.png",
  "inter esportiu malgrat cfs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001010371_Escut_Inter_Esportiu_Malgrat_Color.png",
  "lloret esportiu 2012 club futbol sala azul a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png",
  "sant juli de ramis negre e f s a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png",
  "porqueres club f s vermell a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651471_cfsporqueres_200x200.png",
  "club esportiu la salle gr cia a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178372_La_SalleB.png",
  "sant antoni futsal assoc afvi a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188131_15729_SANT_ANTONI_B.png",
  "futsal peixaters anglada matar c e d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "martinenc fc a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000577607_martinenc-200x200.png",
  "autoescola santicars unio futbol sala martorell a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000677087_pmfsmartorell_200x200.png",
  "autoescola santicars unio futbol sala martorell": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000677087_pmfsmartorell_200x200.png",
  "rubi cefs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000065941_escudo_para_federacion.png",
  "rubi cefs": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651116_escudo_para_federacion.JPG",
  "esparreguera cfs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000000133_escut_nou.png",
  "castellbisbal f s a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000664695_fscastellbisbal_200x200.png",
  "castellbisbal  s": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000664695_fscastellbisbal_200x200.png",
  "abrera  esportiu grup corp": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000572537_abrerafs_200x200.png",
  "sant andreu de la barca cfs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816277_standreu_200.png",
  "molins 99 cfs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000595390_molins_200x200.png",
  "fundaci terrassa fc 1906 c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000988633_TERRASSAFCnou.png",
  "palleja fs d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000572488_pallejacfs_200x200.png",
  "futsal montpedros club b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000212407_IMG-20150604-WA0009.png",
  "castellbisbal fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000664695_fscastellbisbal_200x200.png",
  "unio fs mollet d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000885217_uniofsmollet_200.png",
  "cn caldes fs d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000813059_9817_Caldes_200.png",
  "futsal terrassa les saveurs club esp a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000581198_terrassa_200x200.png",
  "girona futsal b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001026404_Escudo_Girona_Futsal__.png",
  "efs palafolls c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000833583_sanluispalafolls_200.png",
  "porqueres club f s a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651471_cfsporqueres_200x200.png",
  "lloret cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png",
  "cet 10 fs artos sports club c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000096073_1_1402483146_LOGO-CET10.png",
  "cet 10  artos sports": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000155433_logo_cet_10.jpg",
  "la nova esquerra cf a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967726_00100_0000965012_escut.png",
  "la nova esquerra cf": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967726_00100_0000965012_escut.png",
  "poble nou at": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000310887_Logo_Facebook.fw.png",
  "maristes sants les corts ce b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000149860_Logo_JPG.png",
  "fs castelldefels jumarplay c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "maristes montserrat lleida b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000063310_ESCUT_CLUB_ESPORTIU_MARISTES_MONTSERRAT_LLEIDA.png",
  "cfs almacelles a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000791499_almacellescfs_200x200.png",
  "palleja fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000572488_pallejacfs_200x200.png",
  "sant joan despi cfs grocasa b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661624_stjoandespicfs_200x200.png",
  "c f s sitges a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001312706_chiches.jpg",
  "s sitges": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001312706_chiches.jpg",
  "gav l pez roca academy": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001270581_gavafs.png",
  "ce sala tr3s gav a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574918_tr3s-gava_200x200.png",
  "futsal sant feliu oab 4 0 a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820666_fs_santfeliu_200.png",
  "castellvell del camp c f a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001232552_3316.jpg",
  "castellvell del camp": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001232552_3316.jpg",
  "cfs mediterrani cambrils a a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000814510_cambirlsM_200.png",
  "mediterrani cambrils": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000814510_cambirlsM_200.png",
  "futsal monistrol 2016 assoc esp b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484978_FUTSAL_MONISTROL_2016_ASSOC.ESP._copia.png",
  "futsal athletic vilatorrada e": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000315979_ESCUDO_TOP.png",
  "cefs santpedor b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000951479_15386_Santpedor_Futbol_Sala_200x200.png",
  "ce maristes rubi c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967676_00100_0000945801_CLB_1617_LGS_Club_Transparent.png",
  "ue cardona a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000747585_uecardona_200x200.png",
  "sant andreu de la barca cfs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816277_standreu_200.png",
  "fs olesa d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000582759_olesa_200x200.png",
  "futsal lluis millet a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001226558_MILLET.png",
  "lluis millet": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001226558_MILLET.png",
  "futsal construcciones jordan matar c e e": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "construcciones jordan matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "montsant fs d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000577613_montsant_200x200.png",
  "maristes ademar  esportiu": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000913906_alguaire_200.png",
  "sant adri futsal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001127612_ast.png",
  "sant adri": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001127612_ast.png",
  "afa la llauna badalona vii a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188159_16209_La_LLauna_C.png",
  "fs solsona tallers t mesis b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213553_Escut.png",
  "ozone futsal lleida a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000703201_lleidafutsal_200x200.png",
  "metaga futsal bin far a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000949753_15820_Associacion_DEportiva_Verdinegra_200x200.png",
  "maristes montserrat lleida ce c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000063310_ESCUT_CLUB_ESPORTIU_MARISTES_MONTSERRAT_LLEIDA.png",
  "atletic la seu andbus a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820664_ac_laseu_200.png",
  "cfs miso 2014 balaguer vedruna b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "col santo angel ccr baixsud de gav": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001382869_CCRBAIXSUD.jpg",
  "futsal cervello ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000458778_cervello.png",
  "cervello": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000458778_cervello.png",
  "club futbol sala cubelles a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000823219_cfsc_200.png",
  "futbol sala cubelles": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000823219_cfsc_200.png",
  "licuom futsal vicenti a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816148_castellet_200.png",
  "licuom  vicenti": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816148_castellet_200.png",
  "gut gar obras y servicios fs montbui b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000264652_73630_166514223374053_1351038_n.png",
  "gut gar obras y servicios  montbui": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000264652_73630_166514223374053_1351038_n.png",
  "esparreguera c f s a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000000133_escut_nou.png",
  "esparreguera   s": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000000133_escut_nou.png",
  "escola futbol sala vilanova del cam": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000821628_ef_vilanova_200.png",
  "unio futbol sala martorell a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000677087_pmfsmartorell_200x200.png",
  "unio futbol sala martorell": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000677087_pmfsmartorell_200x200.png",
  "f s olesa b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000582759_olesa_200x200.png",
  "s olesa": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000582759_olesa_200x200.png",
  "fs castellldefels transports cao c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "castellldefels transports cao": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "futsal avicola vinyals matar c e f": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "avicola vinyals matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "cet10 fs d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000096073_1_1402483146_LOGO-CET10.png",
  "fs fortaleza a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000892071_fortaleza_200.png",
  "fortaleza": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000892071_fortaleza_200.png",
  "cfs ciutat de matar c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268563_mataro.PNG",
  "efs gr vol a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001138342_logo_sin_fondo.png",
  "gr vol": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001138342_logo_sin_fondo.png",
  "europa": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000735880_europa_200x200.png",
  "maristes ademar club esportiu b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000913906_alguaire_200.png",
  "ce futsal tortosa autoescoles montes a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188139_15672_FUTSAL_TORTOSA_C.png",
  "tortosa autoescoles montes": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188139_15672_FUTSAL_TORTOSA_C.png",
  "cfs vendrell verd a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000665425_efsvendrell_200x200.png",
  "vendrell verd": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000665425_efsvendrell_200x200.png",
  "montblanc cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000656054_montblancfs_200x200.png",
  "acci sant marti b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000005012_Accio 2009-2010.png",
  "acci sant marti": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000006893_ACCIO.jpg",
  "jesu tes el clot  esportiu": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001127609_Logo_Club_Clot__11_.png",
  "cet 10 d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000096073_1_1402483146_LOGO-CET10.png",
  "montsant cfs e": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000577613_montsant_200x200.png",
  "martinenc fc b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000577607_martinenc-200x200.png",
  "martinenc fc": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000577607_martinenc-200x200.png",
  "coret associacio esportiva b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001066569_coret.png",
  "aesa les glories e": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000334967_AESA.png",
  "inter esportiu malgrat cfs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001010371_Escut_Inter_Esportiu_Malgrat_Color.png",
  "vilafant club futbol sala b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000656812_vilafantfs_200x200.png",
  "sant julia de ramis verd e f s b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png",
  "porqueres club f s blanc b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651471_cfsporqueres_200x200.png",
  "futsal campdevanol a e a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268543_campdevanol.png",
  "escola futbol sala ripoll club b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png",
  "fs montbui b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000264652_73630_166514223374053_1351038_n.png",
  "futsal vicenti b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816148_castellet_200.png",
  "vicenti": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816148_castellet_200.png",
  "olo fc a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001001270_escut_hd.png",
  "olo fc": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001001270_escut_hd.png",
  "font rubi": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001127603_IMG_0306.png",
  "santpedor c e f s a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000951479_15386_Santpedor_Futbol_Sala_200x200.png",
  "santpedor    s": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000951479_15386_Santpedor_Futbol_Sala_200x200.png",
  "futsal corbera assoc esp a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000951471_15819_Futsal_Corbera_Assoc_Esp_200x200.png",
  "jesus maria c e a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001113642_logo_CEJMSG.jpg",
  "jesus maria": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001113642_logo_CEJMSG.jpg",
  "safa horta a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001153202_colegi_safa_horta_blau.png",
  "safa horta": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001153202_colegi_safa_horta_blau.png",
  "cet 10 fs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000096073_1_1402483146_LOGO-CET10.png",
  "sant antoni futsal assoc afvi b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188131_15729_SANT_ANTONI_B.png",
  "sant antoni  assoc afvi": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188131_15729_SANT_ANTONI_B.png",
  "ozone  lleida": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000703201_lleidafutsal_200x200.png",
  "futsal ser s esportiu a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000748758_escolaponent_200x200.png",
  "ser s esportiu": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000748758_escolaponent_200x200.png",
  "ponent futsal alqasr c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000889706_ponentfsalqasr_200.png",
  "ponent  alqasr": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000889706_ponentfsalqasr_200.png",
  "metaga futsal binefar a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000949753_15820_Associacion_DEportiva_Verdinegra_200x200.png",
  "cfs almacelles b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000791499_almacellescfs_200x200.png",
  "ilerkapital cfs pardinyes a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001025829_futbol_sala_pardinyes_sense_fx_rast.png",
  "ilerkapital  pardinyes": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001025829_futbol_sala_pardinyes_sense_fx_rast.png",
  "ponent futsal alqasr b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000889706_ponentfsalqasr_200.png",
  "segri esport club b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000703201_lleidafutsal_200x200.png",
  "segri esport": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000703201_lleidafutsal_200x200.png",
  "metaga futsal bin far b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000949753_15820_Associacion_DEportiva_Verdinegra_200x200.png",
  "jesus maria ce b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001113642_logo_CEJMSG.jpg",
  "acci sant marti c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000005012_Accio 2009-2010.png",
  "arrels ae fs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001025624_AE_FS_ARRELS__1_.png",
  "jesus maria ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001113642_logo_CEJMSG.jpg",
  "cet10 e": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000155433_logo_cet_10.jpg",
  "maristes sants les corts ce c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000149860_Logo_JPG.png",
  "ipse el pilar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000119218_IPSE_ok1.png",
  "aecs l hospitalet f": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000035089_ESCUDO_AECS_grande.png",
  "gav l pez roca academy d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001270581_gavafs.png",
  "joventut les corts c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000576097_joventut_les_corts_200x200.png",
  "sant adri futsal b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001127612_ast.png",
  "efs balaguer comtat d urgell d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816442_efs_balaguer_200.png",
  "agramunt torrons vicens": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000262877_escut_CFS_AGRAMUNT.png",
  "cfs construccions i promocions roc oliva linyola a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "construccions i promocions roc oliva linyola": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "cfs villart log stic balaguer vedruna b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "villart log stic balaguer vedruna": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "corbins auto cfs corbins a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188275_15657_CORBINS_FS_B.png",
  "corbins auto  corbins": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188275_15657_CORBINS_FS_B.png",
  "ue peramola fs cadet a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000837660_peramola_200.png",
  "fs solsona c mping el solson s b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213553_Escut.png",
  "atl tic la seu sk ll a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820664_ac_laseu_200.png",
  "cet 10 fs artos sports club e": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000096073_1_1402483146_LOGO-CET10.png",
  "cornella cfs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000936799_15176_cornellacfs_200x200.png",
  "ce revodur barri riera c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000591830_riera_200x200.png",
  "serlam11 club futbol sala dierema a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001234359_serlam.JPG",
  "atl tic les corts futsal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001019194_ESCUDO_ALC.png",
  "joventut les corts b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000576097_joventut_les_corts_200x200.png",
  "gav l pez roca academy b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001270581_gavafs.png",
  "cet 10 fs artos sports club f": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000096073_1_1402483146_LOGO-CET10.png",
  "aecs l hospitalet d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000035089_ESCUDO_AECS_grande.png",
  "sitges": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001312706_chiches.jpg",
  "maristes sants les corts ce e": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000149860_Logo_JPG.png",
  "sansur acd": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001117653_Screenshot_20250725_100230_Google_2.jpg",
  "fs castelldefels d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "castelldefels": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "magic sants futsal club esp b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000608901_magic_200x200.png",
  "magic sants   esp": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000608901_magic_200x200.png",
  "atl tic les corts futsal b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001019194_ESCUDO_ALC.png",
  "atl tic les corts": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001019194_ESCUDO_ALC.png",
  "cfs vilanova d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001111945_vnt.png",
  "futsal sant feliu b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820666_fs_santfeliu_200.png",
  "vila rodona cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000808733_cfsvilarodona_200x200.png",
  "cfs vendrell verd b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000665425_efsvendrell_200x200.png",
  "el morell cfs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574645_elmorell_200x200.png",
  "futsal tarragona b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178306_3437_FS_TarragonaB.png",
  "tarragona": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178306_3437_FS_TarragonaB.png",
  "montblanc cfs mart l hum a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000656350_Escut_Cfs._Montblanc.jpg",
  "huracans la selva a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000795442_huracans_200x200.png",
  "castellvell del camp c f b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001232552_3316.jpg",
  "cfs vendrell blau b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000665425_efsvendrell_200x200.png",
  "vendrell blau": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000665425_efsvendrell_200x200.png",
  "el pla de santa maria cef a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001019189_Escut_CEF_El_Pla_de_Santa_Maria.png",
  "el pla de santa maria cef": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001019189_Escut_CEF_El_Pla_de_Santa_Maria.png",
  "el morell cfs blau b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574645_elmorell_200x200.png",
  "el morell  blau": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574645_elmorell_200x200.png",
  "montblanc cfs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000656054_montblancfs_200x200.png",
  "glassdrive cfs sant boi b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000740549_cfssantboi_200x200.png",
  "glassdrive  sant boi": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000740549_cfssantboi_200x200.png",
  "athletic torre roja b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000823560_at_torreroja_200.png",
  "futsal cervell ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000458778_cervello.png",
  "cervell": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000458778_cervello.png",
  "storm  futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001030379_15786_200.png",
  "palleja fs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000572488_pallejacfs_200x200.png",
  "futsal athletic vilatorrada d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000315979_ESCUDO_TOP.png",
  "col santo angel ccr baixsud de gav b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001382869_CCRBAIXSUD.jpg",
  "sant joan despi cfs grocasa c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661624_stjoandespicfs_200x200.png",
  "futsal sant feliu c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820666_fs_santfeliu_200.png",
  "cfs mediterrani cambrils b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000814510_cambirlsM_200.png",
  "futsal tarragona a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178306_3437_FS_TarragonaB.png",
  "castellvell del camp c f c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001232552_3316.jpg",
  "cfs reus b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000848895_cfsreus_200.png",
  "cfs la presentaci reus b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000823218_lapresentacio_200.png",
  "futsal experience amposta b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000669181_expamposta_200x200.png",
  "maristes sants les corts ce d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000149860_Logo_JPG.png",
  "tasty tandem cfs sant boi a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000740549_cfssantboi_200x200.png",
  "tasty tandem  sant boi": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000740549_cfssantboi_200x200.png",
  "aecs l hospitalet e": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000035089_ESCUDO_AECS_grande.png",
  "gav l pez roca academy c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001270581_gavafs.png",
  "cfs sitges c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001312706_chiches.jpg",
  "ce sala tr3s gav marmoles qui onero b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574918_tr3s-gava_200x200.png",
  "cfs vendrell blau a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000665425_efsvendrell_200x200.png",
  "futsal monistrol 2016 assoc esp a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484978_FUTSAL_MONISTROL_2016_ASSOC.ESP._copia.png",
  "fs montbui c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000264652_73630_166514223374053_1351038_n.png",
  "efs masquefa b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653359_masquefa_200x200.png",
  "sant sadurni f s b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921830_15408_San_Sadurni_FS_200.png",
  "fs olesa c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000582759_olesa_200x200.png",
  "cfs sant boi b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000740549_cfssantboi_200x200.png",
  "sant boi": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000740549_cfssantboi_200x200.png",
  "escola daina isard ass esport c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816425_daina_200.png",
  "futsal sant feliu area domus c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820666_fs_santfeliu_200.png",
  "ce futsal tortosa distribucions colomines a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188139_15672_FUTSAL_TORTOSA_C.png",
  "tortosa distribucions colomines": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188139_15672_FUTSAL_TORTOSA_C.png",
  "f s sant sadurni b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921830_15408_San_Sadurni_FS_200.png",
  "futsal monistrol 2016 ae a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484978_FUTSAL_MONISTROL_2016_ASSOC.ESP._copia.png",
  "fs olesa b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000582759_olesa_200x200.png",
  "c f s sitges hotel sunway a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001312706_chiches.jpg",
  "ae badalona futsal iris b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188122_15339_FUTSAL_IRIS_D.png",
  "futsal arenys de mar b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190045_16131_FUTSAL_Arenys_C.png",
  "pera zamora futsal pineda a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188245_16427_PINEDA.png",
  "pera zamora  pineda": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188245_16427_PINEDA.png",
  "futsal alma expendedoras matar c e b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "alma expendedoras matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "cfs palau transports mu oz salgado a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000799374_palausolitacfs_200x200.png",
  "palau transports mu oz salgado": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000799374_palausolitacfs_200x200.png",
  "sant juli de ramis verd e f s b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png",
  "futsal pineda a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188245_16427_PINEDA.png",
  "pineda": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188245_16427_PINEDA.png",
  "tmp automatismes canet fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000294361_004canet.png",
  "tmp automatismes canet": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000655580_escudo-4302.jpg",
  "futsal comas matar c e a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "comas matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "futsal pineda b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188245_16427_PINEDA.png",
  "futsal cambridge school matar c e c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "cambridge school matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "canet fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000294361_004canet.png",
  "santa coloma futsal c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485966_SANTA_COLOMA_FUTSAL_copia.png",
  "bufala c f b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000894175_bufalacf_200.png",
  "bufala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000894175_bufalacf_200.png",
  "catala atletic fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000291022_AT_CATALA_logo200x200-page-001.png",
  "catala atletic": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000291022_AT_CATALA_logo200x200-page-001.png",
  "ae sant andreu a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000334967_AESA.png",
  "bufan vols sant juli de ramis negre efs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png",
  "bufan vols sant juli de ramis negre": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png",
  "cfs palau transports jornet a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000799374_palausolitacfs_200x200.png",
  "palau transports jornet": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000799374_palausolitacfs_200x200.png",
  "futsal arenys de mar c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190045_16131_FUTSAL_Arenys_C.png",
  "futsal tancaments aluvidres matar c e c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "tancaments aluvidres matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "marc serra pni hummel alella fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000284408_escut.png",
  "marc serra pni hummel alella": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000284408_escut.png",
  "santvicenti club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574715_fssantvicenti_200x200.png",
  "santvicenti  futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574715_fssantvicenti_200x200.png",
  "mon jardi dosrius fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190047_15361_Dosrius_E.png",
  "mon jardi dosrius": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190047_15361_Dosrius_E.png",
  "lli a de vall club futbol sala b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001240266_escudo2027.png",
  "palamos c f s a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188112_9861_PALAMOS_B.png",
  "palamos   s": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188112_9861_PALAMOS_B.png",
  "sant juli de ramis efs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png",
  "lloret esportiu 2012  futbol sala azul": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png",
  "porqueres   s vermell": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651471_cfsporqueres_200x200.png",
  "electrocarretero montcada a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000861974_montcadafs_200.png",
  "electrocarretero montcada": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000861974_montcadafs_200.png",
  "futsal vila reanult malgrat matar c e a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "vila reanult malgrat matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "c n caldes f s a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000813059_9817_Caldes_200.png",
  "n caldes  s": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000813059_9817_Caldes_200.png",
  "aiguafreda cf sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000853238_fsaiguafreda_200x200.png",
  "cefs ciutat de granollers": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188150_15514_FS_CIUTAT_GRANOLLERS_C.png",
  "fs sant celoni infantil a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000974978_Picsart_23_09_29_13_19_03_924.png",
  "sant celoni infantil": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000974978_Picsart_23_09_29_13_19_03_924.png",
  "cet 10 fs d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000096073_1_1402483146_LOGO-CET10.png",
  "ripollet fs e": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188110_9842_RIPOLLET_C.png",
  "sd espanyol adedi a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001111952_SDE_removebg_preview.png",
  "sd espanyol adedi": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001111952_SDE_removebg_preview.png",
  "futsal bouco matar c e a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "bouco matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "sport sala sta perpetua los 4 puntos a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001229746_SALAPERPET.jpg",
  "jj finques badalona futsal iris a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188122_15339_FUTSAL_IRIS_D.png",
  "jj finques badalona  iris": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188122_15339_FUTSAL_IRIS_D.png",
  "esportiu la salle gr cia": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178372_La_SalleB.png",
  "fs castelldefels jumar play a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "castelldefels jumar play": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "fs sant celoni a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000974978_Picsart_23_09_29_13_19_03_924.png",
  "sant celoni": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000974978_Picsart_23_09_29_13_19_03_924.png",
  "manlleu 2015 fs ce b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653585_manlleufs_200x200.png",
  "manlleu 2015": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653585_manlleufs_200x200.png",
  "ripollet fs d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188110_9842_RIPOLLET_C.png",
  "sport sala santa perpetua carns cuestas b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001239327_SALAPERPET.jpg",
  "sport sala santa perpetua carns cuestas": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001239327_SALAPERPET.jpg",
  "les corts ubae a e b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001194949_LOGO_50_COLOR.png",
  "montsant cfs ce santa coloma a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485966_SANTA_COLOMA_FUTSAL_copia.png",
  "montsant   santa coloma": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485966_SANTA_COLOMA_FUTSAL_copia.png",
  "galzeran club futsal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001231040_FOST.png",
  "grups arrahona f s c nou escorial a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001229748_ARRAHONA.jpg",
  "fs union llagostense a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000817459_llagostense_200.png",
  "descartes futbol club a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001226389_DESCARTES.png",
  "sport sala sta perpetua m skdeportes b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001229746_SALAPERPET.jpg",
  "alzina ae a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963496_00100_0000949986_Escudo_Alzina.png",
  "cet 10 fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000096073_1_1402483146_LOGO-CET10.png",
  "ciutat vella assoc deportiva a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001153207_AECV_Logo_H1.png",
  "futsal el reno matar c e b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "olimpyc floresta b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268546_floresta.png",
  "olimpyc floresta": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268546_floresta.png",
  "fs castelldefels iguana d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "castelldefels iguana": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "rubi c e f s a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000065941_escudo_para_federacion.png",
  "rubi    s": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000651116_escudo_para_federacion.JPG",
  "lloret esportiu 2012 club futbol sala naranja b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png",
  "sant juli de ramis efs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png",
  "manlleu 2015 fs ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653585_manlleufs_200x200.png",
  "club esportiu la salle gr cia b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178372_La_SalleB.png",
  "horta futsal club a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963340_15615_Horta_Futsal_200.png",
  "can llong a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000895533_aecampllong_200.png",
  "fs castellbisbal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000664695_fscastellbisbal_200x200.png",
  "sant joan at club a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000003771_50512_309496568719_1234949_n.png",
  "sant joan  at": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000003771_50512_309496568719_1234949_n.png",
  "rubi cefs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000065941_escudo_para_federacion.png",
  "polinya fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188118_15178_POLINYA_C.png",
  "fs castelldefels faga a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "nadal inmobiliaria unio futbol sala martorell a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000677087_pmfsmartorell_200x200.png",
  "nadal inmobiliaria unio futbol sala martorell": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000677087_pmfsmartorell_200x200.png",
  "serlam11 dierema cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001234359_serlam.JPG",
  "serlam11 dierema": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001234359_serlam.JPG",
  "ce vincit proven alenc b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653367_vincit_200x200.png",
  "vincit proven alenc": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653367_vincit_200x200.png",
  "les corts ubae a e d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001194949_LOGO_50_COLOR.png",
  "serlam11 club futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001234359_serlam.JPG",
  "serlam11  futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001234359_serlam.JPG",
  "vincit proven alenc club esp a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653367_vincit_200x200.png",
  "fs castelldefels fevisa c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "col santo ngel ccr baixsud de gav b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001382869_CCRBAIXSUD.jpg",
  "maristes sants les corts b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000149860_Logo_JPG.png",
  "cet 10 fs e": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000096073_1_1402483146_LOGO-CET10.png",
  "athletic torre roja a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000823560_at_torreroja_200.png",
  "les corts ubae ae e": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001194949_LOGO_50_COLOR.png",
  "serlam11 dierema cfs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001234359_serlam.JPG",
  "ce sala tr3s gav gavaoptic b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574918_tr3s-gava_200x200.png",
  "fs castelldefels b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "europreven cfs sant boi a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000279808_1.png",
  "europreven  sant boi": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000740549_cfssantboi_200x200.png",
  "futsal sant feliu paddock a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820666_fs_santfeliu_200.png",
  "sport sala sta perpetua milar sabat": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001239327_SALAPERPET.jpg",
  "futsal pineda c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188245_16427_PINEDA.png",
  "cfs montcada d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000861974_montcadafs_200.png",
  "futsal notalia project matar c e d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "cfs transduran balaguer vedruna a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "transduran balaguer vedruna": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "ciclista aitonenc ceca c e a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190071_16877_Ciclista_A.png",
  "ciclista aitonenc ceca": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190071_16877_Ciclista_A.png",
  "cfs finestrato linyola a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "finestrato linyola": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "fs solsona bar l estaci a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213553_Escut.png",
  "fs castelldefels iguana b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "numatic cfs sant boi a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000740549_cfssantboi_200x200.png",
  "numatic  sant boi": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000740549_cfssantboi_200x200.png",
  "unio futbol sala martorell c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000677087_pmfsmartorell_200x200.png",
  "f s prat advantis b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000663932_fsprat_200x200.png",
  "fs sant vicen dels horts b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484931_ESCOLA_FUTBOL_SALA_JORDI_TORRAS_SANT_VICENc_copia.png",
  "c f s vilanova a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001111945_vnt.png",
  "s vilanova": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001111945_vnt.png",
  "fs sant sadurni b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921830_15408_San_Sadurni_FS_200.png",
  "unio futbol sala martorell b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000677087_pmfsmartorell_200x200.png",
  "ce futsal tortosa atila gym a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188139_15672_FUTSAL_TORTOSA_C.png",
  "tortosa atila gym": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188139_15672_FUTSAL_TORTOSA_C.png",
  "cfs mediterrani cambrils a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000814510_cambirlsM_200.png",
  "montsant fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000577613_montsant_200x200.png",
  "horta": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963340_15615_Horta_Futsal_200.png",
  "jesu tes el clot club esp a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001127609_Logo_Club_Clot__11_.png",
  "jesu tes el clot  esp": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001127609_Logo_Club_Clot__11_.png",
  "coret associacio esportiva c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001066569_coret.png",
  "s sant sadurni": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921830_15408_San_Sadurni_FS_200.png",
  "sallent  at esportiu": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001178385_6626_SallentB.png",
  "inter sentmenat ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001021756_Escut_Inter_Sentmenat.png",
  "inter sentmenat": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001021756_Escut_Inter_Sentmenat.png",
  "aee vedruna puigcerd b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000484739_AEE_VEDRUNA_PUIGCERDa.png",
  "futsal vicenti a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816148_castellet_200.png",
  "escola futbol sala vilanova del cam b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000821628_ef_vilanova_200.png",
  "esparreguera c f s c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000000133_escut_nou.png",
  "fs sant sadurni c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921830_15408_San_Sadurni_FS_200.png",
  "c f s tarrega a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001028403_LOGO_CFS_TARREGA_NOU_SENSE_FONDO.png",
  "s tarrega": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001028403_LOGO_CFS_TARREGA_NOU_SENSE_FONDO.png",
  "cfs english with john balaguer vedruna a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "english with john balaguer vedruna": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "fs solsona l est tica elisabet serra a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213553_Escut.png",
  "montsant cfs d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000577613_montsant_200x200.png",
  "ce vincit proven alenc c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653367_vincit_200x200.png",
  "escuelas salesianas san jose b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190099_15801_Bosco.png",
  "escuelas salesianas san jose": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190099_15801_Bosco.png",
  "mecanoviga eixample d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756515_cfseixample_200x200.png",
  "mecanoviga eixample": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756515_cfseixample_200x200.png",
  "jesu tes gr cia col legi kostka ce b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001201747_unnamed2.png",
  "cfs indros linyola a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "indros linyola": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "cfs nova fontblanca balaguer vedruna c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "nova fontblanca balaguer vedruna": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "cfs rids daniel balaguer vedruna b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "ponent futsal alcarr s b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000889706_ponentfsalqasr_200.png",
  "ce futsal tortosa roig a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188139_15672_FUTSAL_TORTOSA_C.png",
  "tortosa roig": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188139_15672_FUTSAL_TORTOSA_C.png",
  "tivissa c e": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485988_TIVISSA,_C.E._copia.png",
  "magic sants futsal club esp a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000608901_magic_200x200.png",
  "col santo angel ccr baixsud de gav c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001382869_CCRBAIXSUD.jpg",
  "serlam11 club futbol sala dierema b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001234359_serlam.JPG",
  "serlam11  futbol sala dierema": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001234359_serlam.JPG",
  "escuelas salesianas san jose c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001190099_15801_Bosco.png",
  "fs solsona llibreria verdaguer b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213553_Escut.png",
  "atl tic la seu frankfurt heidelberg a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820664_ac_laseu_200.png",
  "cfs nova fontblanca balaguer vedruna b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "aes la senia stockplus a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000662159_lasenia_200x200.png",
  "aes la senia stockplus": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000662159_lasenia_200x200.png",
  "ce futsal tortosa blau b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188139_15672_FUTSAL_TORTOSA_C.png",
  "tortosa blau": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188139_15672_FUTSAL_TORTOSA_C.png",
  "futsalevents reus b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268529_reus.png",
  "futsalevents reus": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268529_reus.png",
  "sant just f s projectes ribes s l a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000002716_nuevo escudo2.png",
  "alhe a club esp b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661366_alhena_200x200.png",
  "ce sala tr3s gav marmoles qui onero a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574918_tr3s-gava_200x200.png",
  "col santo angel ccr baixsud de gav d": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001382869_CCRBAIXSUD.jpg",
  "cfs torredembarra a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485992_TORREDEMBARRA_C.F.S._copia.png",
  "torredembarra": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485992_TORREDEMBARRA_C.F.S._copia.png",
  "ce futsal tortosa negre c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188139_15672_FUTSAL_TORTOSA_C.png",
  "tortosa negre": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188139_15672_FUTSAL_TORTOSA_C.png",
  "cfs vendrell a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000665425_efsvendrell_200x200.png",
  "vendrell": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000665425_efsvendrell_200x200.png",
  "platense calafell b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188146_15605_PLATENSE_B.png",
  "futsalevents reus a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268529_reus.png",
  "escola futbol sala vilanova c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000821628_ef_vilanova_200.png",
  "escola futbol sala vilanova": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000821628_ef_vilanova_200.png",
  "odena cfs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661336_cfsodena_200x200.png",
  "cfs sant boi c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000740549_cfssantboi_200x200.png",
  "el morell cfs c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000574645_elmorell_200x200.png",
  "futsal valls b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000665031_futsalvalls_200x200.png",
  "base 2012 pallaresos club a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001107664_Escut_Pallaresos_2025_png.png",
  "santa coloma futsal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485966_SANTA_COLOMA_FUTSAL_copia.png",
  "lluis millet cp a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001226558_MILLET.png",
  "lluis millet cp": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001226558_MILLET.png",
  "sd espanyol adedi b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001111952_SDE_removebg_preview.png",
  "muixi equestrian fs casserres a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001038060_CASSERRES.png",
  "cuina estudi futsal vicenti a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816148_castellet_200.png",
  "escola futbol sala vilanova del cami b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000821628_ef_vilanova_200.png",
  "barnaretols 47 cfs sant boi a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000740549_cfssantboi_200x200.png",
  "barnaretols 47  sant boi": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000740549_cfssantboi_200x200.png",
  "gelida industrial fsc": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000741457_gelidafs_200x200.png",
  "lloret esportiu 2012  futbol sala naranja": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png",
  "vilafant club futbol sala c": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000656812_vilafantfs_200x200.png",
  "ozone bowling futsal lleida a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000703201_lleidafutsal_200x200.png",
  "cfs cal xirricl balaguer vedruna a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "cal xirricl balaguer vedruna": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "cfs petrolis de barcelona s a linyola a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "petrolis de barcelona s  linyola": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "fs solsona tony s pizza b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213553_Escut.png",
  "fs solsona escola idiomes sara mal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213553_Escut.png",
  "atletic la seu construccions pluvinet a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820664_ac_laseu_200.png",
  "cfs linyola b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "tremp c f sala a a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188089_16914_TREMP_CFS.B.png",
  "cfs torredembarra": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485992_TORREDEMBARRA_C.F.S._copia.png",
  "futsal finques alarona matar c e a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "finques alarona matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "futsal snoopy matar c e a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "snoopy matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "sport sala santa perpetua m skdeportes a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001239327_SALAPERPET.jpg",
  "aiguafreda cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000853238_fsaiguafreda_200x200.png",
  "montornes fs ae a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188170_19196_MONTORNES_B.png",
  "olimpyc floresta fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001268546_floresta.png",
  "maristes rubi ca n alzamora a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967676_00100_0000945801_CLB_1617_LGS_Club_Transparent.png",
  "maristes ademar ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000913906_alguaire_200.png",
  "futsal iris badalona ae a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188122_15339_FUTSAL_IRIS_D.png",
  "fs castelldefels a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "futsal vicenti club esportiu a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000816148_castellet_200.png",
  "futsal iris badalona assoc esp a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188122_15339_FUTSAL_IRIS_D.png",
  "f s castelldefels jc10 a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "s castelldefels jc10": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "fs castelldefels jc10 a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "castelldefels jc10": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "sant juli de ramis negre efs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png",
  "cfs esports montsec balaguer vedruna a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "esports montsec balaguer vedruna": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "cfs aj enginyers linyola a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "aj enginyers linyola": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "fruites prud ncio ser s futsal esportiu a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000748758_escolaponent_200x200.png",
  "fruites prud ncio ser s  esportiu": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000748758_escolaponent_200x200.png",
  "cfs topelec linyola b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "topelec linyola": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "les corts ae a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001194949_LOGO_50_COLOR.png",
  "les corts": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001194949_LOGO_50_COLOR.png",
  "mgc instal lacions fs casserres a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001038060_CASSERRES.png",
  "mgc instal lacions  casserres": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001038060_CASSERRES.png",
  "mecanoviga eixample a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756515_cfseixample_200x200.png",
  "fs sabadell femeni b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000773375_sabadellfemfs_200x200.png",
  "blanesport 83 fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001069481_blaness.png",
  "cd la concordia sant andreu ae a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000334967_AESA.png",
  "cd la concordia sant andreu": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000334967_AESA.png",
  "futsi atl tico navalcarnero": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000662406_futsi.png",
  "melilla cd torreblanca": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000748656_TORREBLANCA.jpg",
  "poio pescamar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489314_POIO_FS_copia.png",
  "fsf castro bloques cando": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000950531_00100_0001098065_escudo_nenas.jpg",
  "stv rold n": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000748657_ROLDAN.jpg",
  "lbtl futsal alcantarilla": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000950529_AaulfSGTcVRz.60x60.jpg",
  "lbtl  alcantarilla": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000950529_AaulfSGTcVRz.60x60.jpg",
  "ourense ontime": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000748652_OURENSE.jpg",
  "mrb m stoles fsf": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000489249_FSF_MOSTOLES_copia.png",
  "arriva ad alcorcon": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000488958_AD_ALCORCON_FSF_copia.png",
  "el gaitero rodiles fsf": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001242370_Escudo_RODILES.png",
  "estrela futsal": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001242376_ESCUDO_ESTRELA.png",
  "estrela": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001242376_ESCUDO_ESTRELA.png",
  "nueces de ronda atl tico torcal": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000817167_TORCAL.jpg",
  "ad ceuta fc": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001125635_png_clipart_ad_ceuta_escudo_logo_football_spanish_football_clubs_logos_thumbnail.png",
  "guadalcacin fsf": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000436912_guadalcacin.png",
  "wanapix aldelis intersala 10": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001242364_Escudo_WANAPIX",
  "futsal cartonajes pans matar ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "cartonajes pans matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "sant sadurni fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921830_15408_San_Sadurni_FS_200.png",
  "feder ptics brosed almacelles a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000791499_almacellescfs_200x200.png",
  "lloret de mar 2015 femeni cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000650504_lloret_200x200.png",
  "sant julia de ramis fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png",
  "sant feliu de codines cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000967661_sfcfs.png",
  "grupo reciclarte cesar augusta": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000662331_CESAR_OK.jpg",
  "fs sabadell femeni a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000773375_sabadellfemfs_200x200.png",
  "feme castellon cfs": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000436916_castello.png",
  "feme castellon": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000436916_castello.png",
  "solarmon les gl ries 2014 cd la concordia a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001186200_2090_CONCORDIA.png",
  "solarmon les gl ries 2014 cd la concordia": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001186200_2090_CONCORDIA.png",
  "ae penya esplugues salvat log stica a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000662686_penyaesplugues_200x200.png",
  "mecanoviga eixample b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000756515_cfseixample_200x200.png",
  "apa poble sec ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001170981_escut_apa_net.png",
  "apa poble sec": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001170981_escut_apa_net.png",
  "palmasec cfs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820657_palmasec_200.png",
  "sant joan despi cfs riba mecanizados a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661624_stjoandespicfs_200x200.png",
  "sant joan despi  riba mecanizados": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661624_stjoandespicfs_200x200.png",
  "bar granada fs montbui a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000264652_73630_166514223374053_1351038_n.png",
  "bar granada  montbui": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000264652_73630_166514223374053_1351038_n.png",
  "sant andreu ae cd la concordia b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001186200_2090_CONCORDIA.png",
  "sant andreu  cd la concordia": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001186200_2090_CONCORDIA.png",
  "egara futsalfem a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661326_egarafs_200x200.png",
  "egara futsalfem": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000661326_egarafs_200x200.png",
  "tocaboires futsal terrassa les saveurs ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000581198_terrassa_200x200.png",
  "cfs el catllar at fem a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000758937_elcatllarfs_200x200.png",
  "el catllar at fem": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000758937_elcatllarfs_200x200.png",
  "cfs elitec linyola b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "elitec linyola": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "borges fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000662144_borgesfs_200x200.png",
  "borges": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000662144_borgesfs_200x200.png",
  "sporting montmelo cfs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820659_smontmelo_200.png",
  "horta futsal bielsa ptics a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000963340_15615_Horta_Futsal_200.png",
  "futsal comtal b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000952844_00100_0000951529_01_Futsal_Comtal_Main.png",
  "fruites quanica ser s futsal esportiu a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000748758_escolaponent_200x200.png",
  "fruites quanica ser s  esportiu": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000748758_escolaponent_200x200.png",
  "cfs la dolceta balaguer vedruna a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "la dolceta balaguer vedruna": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000654287_balaguer_200x200.png",
  "cfs on egin linyola a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "on egin linyola": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000971713_Escut_cfs_contorn_vermell__1_.png",
  "ponent futsal alqasr a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000889706_ponentfsalqasr_200.png",
  "fs solsona sertic a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213553_Escut.png",
  "gav lr team fs femen b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001277224_lopez.png",
  "maristes sant joan ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000582931_maristes-200x200.png",
  "ramass garb a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213552_RAMASSA_LOGO___c_pia.png",
  "apa poble sec ce b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001170981_escut_apa_net.png",
  "palmasec cfs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000820657_palmasec_200.png",
  "les corts esp futsal a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921827_15503_Les_Corts_Esp_Futsal_200.png",
  "transgali logistic futsal vilomara a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188133_15719_VILOMARA_B.png",
  "transgali logistic  vilomara": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188133_15719_VILOMARA_B.png",
  "soem  vilanova": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001111945_vnt.png",
  "cfs sitges a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001312706_chiches.jpg",
  "gav lr team fs femen a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001277224_lopez.png",
  "gav lr team  femen": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001277224_lopez.png",
  "cfs sant boi a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000740549_cfssantboi_200x200.png",
  "futsal bell lloc c a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188102_16177_FUTSAL_BELL_LLOC_B.png",
  "la pecadora almacelles b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000791499_almacellescfs_200x200.png",
  "inter alcarr s jalo publicitat a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001229745_ALCARRAS.png",
  "ce futsal tortosa dermisa a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188139_15672_FUTSAL_TORTOSA_C.png",
  "tortosa dermisa": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188139_15672_FUTSAL_TORTOSA_C.png",
  "inter rasquera femeni a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000889718_interrasquera_200.png",
  "futsal gandesa a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188104_16181_FS_GANDESA_B.png",
  "futsal el fogonet d elma matar ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "el fogonet  elma matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "cfs premia de dalt a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000000248_cfs_premiadedalt_escudo_SIN_FONDO.png",
  "premia de dalt": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000000248_cfs_premiadedalt_escudo_SIN_FONDO.png",
  "dental company futsal pineda a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188245_16427_PINEDA.png",
  "dental company  pineda": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188245_16427_PINEDA.png",
  "escola futbol sala ripoll a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png",
  "futsal marlex matar ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "marlex matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "les corts ubae a e a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001194949_LOGO_50_COLOR.png",
  "fs sant sadurn a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921830_15408_San_Sadurni_FS_200.png",
  "sant sadurn": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000921830_15408_San_Sadurni_FS_200.png",
  "fs castelldefels assessoria pear a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "castelldefels assessoria pear": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png",
  "cfs palau wurth industry a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000799374_palausolitacfs_200x200.png",
  "palau wurth industry": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000799374_palausolitacfs_200x200.png",
  "castellbisbal fs bahco a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000664695_fscastellbisbal_200x200.png",
  "sabadell femeni fs b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000773375_sabadellfemfs_200x200.png",
  "futsal issa matar ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "issa matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "racing pineda futbol sala a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000485580_RACING_PINEDA_FUTBOL_SALA_copia.png",
  "racing pineda futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000646614_ESCUT_RACING-1.jpg",
  "futsal i s s a matar ce b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "i s s  matar": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "manlleu 2015 futbol sala club esp a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653585_manlleufs_200x200.png",
  "futsal anma matar ce b": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png",
  "bufala c f a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000894175_bufalacf_200.png",
  "aecs hospitalet a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000035089_ESCUDO_AECS_grande.png",
  "vincit proven alenc ce a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000653367_vincit_200x200.png",
  "arcadi instal lacions fs casserres a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001038060_CASSERRES.png",
  "arcadi instal lacions  casserres": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001038060_CASSERRES.png",
  "fs solsona construccions colell a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213553_Escut.png",
  "vertebral fs casserres a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001038060_CASSERRES.png",
  "vertebral  casserres": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001038060_CASSERRES.png",
  "can tito vilanova cami a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000821628_ef_vilanova_200.png",
  "can tito vilanova cami": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000821628_ef_vilanova_200.png",
  "eg assessors fs casserres a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001038060_CASSERRES.png",
  "eg assessors  casserres": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001038060_CASSERRES.png",
  "fs solsona mare de la font a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001213553_Escut.png",
  "perruqueria judith cfs corbins a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188275_15657_CORBINS_FS_B.png",
  "perruqueria judith  corbins": "https://files.fcf.cat/escudos/clubes/escudos/00100_0001188275_15657_CORBINS_FS_B.png",
  "metaga futsal bin far 8220 a 8221": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000949753_15820_Associacion_DEportiva_Verdinegra_200x200.png",
  "vila rodona club futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000808733_cfsvilarodona_200x200.png",
  "vila rodona  futbol sala": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000808733_cfsvilarodona_200x200.png",
  "cet10 fs a": "https://files.fcf.cat/escudos/clubes/escudos/00100_0000096073_1_1402483146_LOGO-CET10.png"
};

export function formatFcfShieldUrl(urlOrName?: string): string {
  if (!urlOrName || typeof urlOrName !== 'string') return '';
  const trimmed = urlOrName.trim();
  if (!trimmed || trimmed.toLowerCase().includes('default.png')) return '';

  const lower = trimmed.toLowerCase();
  // Ensure official Lloret CFS crest is always used for Lloret teams
  if (lower.includes('lklklk') || (lower.includes('lloret') && !lower.includes('femeni') && !lower.includes('femení'))) {
    return 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png';
  }
  // Ensure official Santa Susanna crest is always used for Santa Susanna
  if (lower.includes('santa susanna') || lower.includes('santa susana')) {
    return 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000830132_ss_futsal_200.png';
  }

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:')) {
    return trimmed;
  }
  const clean = trimmed.replace(/^\/+/, '');
  if (clean.startsWith('files.fcf.cat')) {
    return `https://${clean}`;
  }
  if (clean.includes('escudos/')) {
    return `https://files.fcf.cat/${clean}`;
  }
  const cleanLower = clean.toLowerCase();
  if (cleanLower.endsWith('.png') || cleanLower.endsWith('.jpg') || cleanLower.endsWith('.jpeg') || cleanLower.includes('.png?') || cleanLower.includes('.jpg?')) {
    return `https://files.fcf.cat/escudos/clubes/escudos/${clean}`;
  }

  for (const [key, shieldUrl] of Object.entries(KNOWN_FCF_SHIELDS)) {
    if (key === 'ripoll') {
      if (/\bripoll\b/i.test(lower) && !/\bripollet\b/i.test(lower)) return shieldUrl;
    } else if (lower.includes(key)) {
      return shieldUrl;
    }
  }

  const normName = lower
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/,\s*club/gi, '')
    .replace(/\s+club/gi, '')
    .replace(/^(ce|cf|fs|cfs|efs|ae|cd|cp|atletic|ue)\s+/i, '')
    .replace(/\s+[a-z]$/i, '')
    .trim();

  const hasWordToken = (haystack: string, needle: string): boolean => {
    if (!haystack || !needle || needle.length < 4) return false;
    if ((/\bripoll\b/.test(needle) && /\bripollet\b/.test(haystack)) || (/\bripollet\b/.test(needle) && /\bripoll\b/.test(haystack))) return false;
    const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|\\s|[^a-z0-9])${escaped}(?:$|\\s|[^a-z0-9])`).test(haystack);
  };

  for (const [key, shieldUrl] of Object.entries(KNOWN_FCF_SHIELDS)) {
    if (key === 'ripoll') {
      if (/\bripoll\b/i.test(normName) && !/\bripollet\b/i.test(normName)) return shieldUrl;
    } else if (hasWordToken(normName, key) || (normName.length >= 5 && hasWordToken(key, normName))) {
      return shieldUrl;
    }
  }

  const catalogMatch = FCF_ALL_CATALAN_CLUBS.find(c => {
    if (!c.logoUrl) return false;
    const cName = c.name.toLowerCase();
    const cShort = (c.shortName || '').toLowerCase();
    const safeMatch = (a: string, b: string) => {
      if (!a || !b || a.length < 4 || b.length < 4) return false;
      if ((/\bripoll\b/.test(a) && /\bripollet\b/.test(b)) || (/\bripollet\b/.test(a) && /\bripoll\b/.test(b))) return false;
      return a === b || hasWordToken(a, b) || (a.length >= 5 && hasWordToken(b, a));
    };
    return safeMatch(lower, cName) || (cShort && safeMatch(lower, cShort)) ||
           safeMatch(normName, cName) || (cShort && safeMatch(normName, cShort));
  });
  if (catalogMatch?.logoUrl) return catalogMatch.logoUrl;

  return '';
}

export const formatFcfLogoUrl = formatFcfShieldUrl;

export const FCF_DISCIPLINES = [
  { label: 'Futbol Sala (FCF)', id: '19308236' },
  { label: 'Futbol Camp (FCF)', id: '1' }
];

export const FCF_DELEGATIONS = [
  'Tota Catalunya',
  'Girona',
  'Barcelona',
  'Catalunya Central',
  'Tarragona',
  'Lleida',
  'Maresme',
  'Vallès Occidental',
  'Vallès Oriental',
  'Baix Llobregat',
  'Penedès-Garraf'
];

export const FCF_CATEGORIES = [
  // Senior
  'Segona Catalana FS',
  'Primera Catalana FS',
  'Tercera Catalana FS',
  'Preferent Catalana FS',
  'Divisió d\'Honor Catalana FS',
  // Juvenil
  'Juvenil Segona Divisió FS',
  'Juvenil Primera Divisió FS',
  'Juvenil Divisió d\'Honor FS',
  // Cadet
  'Cadet Segona Divisió FS',
  'Cadet Primera Divisió FS',
  'Cadet Divisió d\'Honor FS',
  // Infantil
  'Infantil Segona Divisió FS',
  'Infantil Primera Divisió FS',
  'Infantil Divisió d\'Honor FS',
  // Aleví
  'Aleví Segona Divisió FS',
  'Aleví Primera Divisió FS',
  'Aleví Divisió d\'Honor FS',
  // Benjamí
  'Benjamí Segona Divisió FS',
  'Benjamí Primera Divisió FS',
  'Benjamí Divisió d\'Honor FS',
  // Prebenjamí & Debutants
  'Prebenjamí FS',
  'Miniprebenjamí FS',
  // Femení
  'Segona Catalana Femenina FS',
  'Primera Catalana Femenina FS',
  'Divisió d\'Honor Femenina FS',
  // Veterans
  'Veterans FS'
];

export interface FcfGroupOption {
  id: string;
  label: string;
  code: string;
}

export function getDemarcationGroupOptions(delegation: string, category?: string): FcfGroupOption[] {
  const del = (delegation || '').toLowerCase();
  
  if (del.includes('girona')) {
    return [
      { id: 'Grup 1', label: 'Grup 1 (Gir. 1) - Ripoll, Banyoles, Porqueres, Salt...', code: 'Gir. 1' },
      { id: 'Grup 2', label: 'Grup 2 (Gir. 2) - Blanes, Lloret, Tossa, Hostalric...', code: 'Gir. 2' },
      { id: 'Grup 3', label: 'Grup 3 (Gir. 3) - Alt Empordà i Baix Empordà', code: 'Gir. 3' },
      { id: 'Grup 7', label: 'Grup 7 (Gir. 7) - Girona Comarcal / Intercomarcal', code: 'Gir. 7' }
    ];
  }

  if (del.includes('barcelona')) {
    return [
      { id: 'Grup 1', label: 'Grup 1 (Bcn. 1) - Vallès Occ. (Ripollet, Sabadell, Rubí...)', code: 'Bcn. 1' },
      { id: 'Grup 2', label: 'Grup 2 (Bcn. 2) - Baix Llobregat (Cornellà, Gavà, Pallejà...)', code: 'Bcn. 2' },
      { id: 'Grup 3', label: 'Grup 3 (Bcn. 3) - Maresme (Mataró, Premià, Masnou...)', code: 'Bcn. 3' },
      { id: 'Grup 4', label: 'Grup 4 (Bcn. 4) - Vallès Oriental (Granollers, Parets...)', code: 'Bcn. 4' },
      { id: 'Grup 5', label: 'Grup 5 (Bcn. 5) - Barcelona Ciutat', code: 'Bcn. 5' },
      { id: 'Grup 6', label: 'Grup 6 (Bcn. 6) - Baix Llobregat Nord & Garraf', code: 'Bcn. 6' },
      { id: 'Grup 7', label: 'Grup 7 (Bcn. 7) - Vallès Occidental Nord', code: 'Bcn. 7' },
      { id: 'Grup 8', label: 'Grup 8 (Bcn. 8) - Penedès i Garraf', code: 'Bcn. 8' }
    ];
  }

  if (del.includes('central')) {
    return [
      { id: 'Grup 1', label: 'Grup 1 (CC. 1) - Manresa, Vic, Berga, Navàs...', code: 'CC. 1' },
      { id: 'Grup 2', label: 'Grup 2 (CC. 2) - Anoia i Catalunya Central Sud', code: 'CC. 2' }
    ];
  }

  if (del.includes('tarragona')) {
    return [
      { id: 'Grup 1', label: 'Grup 1 (Tgn. 1) - Reus, Salou, Cambrils, Valls...', code: 'Tgn. 1' },
      { id: 'Grup 2', label: 'Grup 2 (Tgn. 2) - Terres de l\'Ebre (Tortosa, Amposta)', code: 'Tgn. 2' }
    ];
  }

  if (del.includes('lleida')) {
    return [
      { id: 'Grup 1', label: 'Grup 1 (Lle. 1) - Balaguer, Tàrrega, Mollerussa...', code: 'Lle. 1' },
      { id: 'Grup 2', label: 'Grup 2 (Lle. 2) - Pirineu / La Seu d\'Urgell, Tremp', code: 'Lle. 2' }
    ];
  }

  if (del.includes('maresme')) {
    return [
      { id: 'Grup 1', label: 'Grup 1 (Mar. 1) - Mataró, Premià, Masnou, Arenys', code: 'Mar. 1' },
      { id: 'Grup 2', label: 'Grup 2 (Mar. 2) - Alt Maresme i Tordera', code: 'Mar. 2' }
    ];
  }

  if (del.includes('vallès') || del.includes('valles')) {
    return [
      { id: 'Grup 1', label: 'Grup 1 (Vall. 1) - Sabadell, Terrassa, Rubí', code: 'Vall. 1' },
      { id: 'Grup 2', label: 'Grup 2 (Vall. 2) - Granollers, Mollet, Parets', code: 'Vall. 2' },
      { id: 'Grup 7', label: 'Grup 7 (Vall. 7) - Vallès Comarcal', code: 'Vall. 7' }
    ];
  }

  if (del.includes('baix llobregat')) {
    return [
      { id: 'Grup 1', label: 'Grup 1 (BL. 1) - Cornellà, Sant Boi, Gavà, Viladecans', code: 'BL. 1' },
      { id: 'Grup 2', label: 'Grup 2 (BL. 2) - Martorell, Sant Andreu, Olesa', code: 'BL. 2' }
    ];
  }

  // Default / Tota Catalunya
  return [
    { id: 'Grup Únic', label: 'Grup Únic (Cat. Únic) - Divisió d\'Honor / Categoria Única', code: 'Cat. Únic' },
    { id: 'Grup 1', label: 'Grup 1 (Cat. 1) - Primera Divisió / Preferent', code: 'Cat. 1' },
    { id: 'Grup 2', label: 'Grup 2 (Cat. 2)', code: 'Cat. 2' },
    { id: 'Grup 3', label: 'Grup 3 (Cat. 3 - DHJ)', code: 'Cat. 3' },
    { id: 'Grup 7', label: 'Grup 7 (Cat. 7)', code: 'Cat. 7' }
  ];
}

export interface ParsedFCFTeamCandidate {
  tempId: string;
  name: string;
  cleanBaseName: string;
  letter: string;
  category: string;
  venue?: string;
  streetAddress?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  isRival: boolean;
  isSelected: boolean;
  alreadyExistsInApp: boolean;
  existingTeamId?: string;
}

export interface FCFExtractionResult {
  detectedCategory?: string;
  detectedGroup?: string;
  detectedSeason?: string;
  detectedDelegation?: string;
  sourceType: 'url' | 'full_page' | 'list';
  teams: ParsedFCFTeamCandidate[];
}

const STOP_WORDS = new Set([
  'fs', 'cfs', 'cefs', 'ce', 'ae', 'efs', 'club', 'futbol', 'sala', 'futsal',
  'de', 'del', 'la', 'el', 'les', 'els', 'd', 'l', 'a', 'b', 'c', 'd', 'e',
  'senior', 'sènior', 'juvenil', 'cadet', 'infantil', 'alevi', 'aleví', 'benjami', 'benjamí', 'prebenjami', 'prebenjamí',
  'femeni', 'femení', 'masculi', 'masculí', 'primera', 'segona', 'tercera', 'honor', 'preferent'
]);

export function normalizeClubBaseName(str: string): string {
  if (!str) return '';
  return str
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 1 && !STOP_WORDS.has(w))
    .join(' ')
    .trim();
}

function computeSimilarity(str1: string, str2: string): number {
  if (!str1 || !str2) return 0;
  const s1 = str1.toLowerCase().trim();
  const s2 = str2.toLowerCase().trim();
  if (s1 === s2) return 100;

  const norm1 = normalizeClubBaseName(s1);
  const norm2 = normalizeClubBaseName(s2);

  if (norm1 && norm2) {
    if (norm1 === norm2) return 100;

    // Prevent Ripoll vs Ripollet false positives
    const hasRipoll1 = /\bripoll\b/.test(norm1);
    const hasRipoll2 = /\bripoll\b/.test(norm2);
    const hasRipollet1 = norm1.includes('ripollet');
    const hasRipollet2 = norm2.includes('ripollet');
    if ((hasRipoll1 && !hasRipollet1 && hasRipollet2) || (hasRipoll2 && !hasRipollet2 && hasRipollet1)) {
      return 0;
    }

    if (norm1.includes(norm2) || norm2.includes(norm1)) return 90;
    
    // Check word matches only on normalized words (no stop words)
    const words1 = norm1.split(/\s+/).filter(w => w.length > 2);
    const words2 = norm2.split(/\s+/).filter(w => w.length > 2);
    let matches = 0;
    for (const w1 of words1) {
      for (const w2 of words2) {
        if (w1 === w2 || (w1.length > 3 && (w1.includes(w2) || w2.includes(w1)))) {
          matches++;
          break;
        }
      }
    }
    if (matches > 0 && Math.min(words1.length, words2.length) > 0) {
      const ratio = matches / Math.max(words1.length, words2.length);
      return Math.round(ratio * 80);
    }
  }

  return 0;
}

export function searchFCFTeams(
  query: string,
  categoryFilter?: string,
  delegationFilter?: string,
  appTeams?: Array<{ name: string; venue?: string; streetAddress?: string; city?: string; latitude?: number; longitude?: number; category?: string }>
): FCFTeamAddressInfo[] {
  // Convert appTeams into FCFTeamAddressInfo format
  const appTeamsFormatted: FCFTeamAddressInfo[] = (appTeams || []).map(t => ({
    name: t.name,
    venue: t.venue || `Pabellón de ${t.name}`,
    streetAddress: t.streetAddress || '',
    city: t.city || '',
    category: t.category || 'Tu Equipo en la App',
    delegation: 'En tu App',
    latitude: t.latitude || 41.5,
    longitude: t.longitude || 2.1,
    source: 'app'
  }));

  // Combine app teams (prioritized) and federation directory
  const baseList: FCFTeamAddressInfo[] = [
    ...appTeamsFormatted,
    ...FCF_CATALAN_CLUBS_DIRECTORY
  ];

  // Filter by category or delegation if specified
  let filtered = baseList.filter(club => {
    // If it is from app, always allow unless explicit mismatch
    if (club.source === 'app') return true;
    if (categoryFilter && categoryFilter !== 'all') {
      if (!club.category.toLowerCase().includes(categoryFilter.toLowerCase())) return false;
    }
    if (delegationFilter && delegationFilter !== 'all') {
      if (!club.delegation.toLowerCase().includes(delegationFilter.toLowerCase())) return false;
    }
    return true;
  });

  if (!query || query.trim().length === 0) {
    return filtered.length > 0 ? filtered : baseList;
  }

  const q = query.toLowerCase().trim();

  const scored = filtered.map(club => {
    const nameScore = computeSimilarity(club.name, q);
    const cityScore = computeSimilarity(club.city, q);
    const venueScore = computeSimilarity(club.venue, q);
    const catScore = computeSimilarity(club.category, q);
    // Give bonus to app's own teams
    const appBonus = club.source === 'app' ? 20 : 0;
    const maxScore = Math.max(nameScore, cityScore, venueScore, catScore) + appBonus;
    return { club, score: maxScore };
  });

  const results = scored
    .filter(item => item.score >= 50)
    .sort((a, b) => b.score - a.score)
    .map(item => item.club);

  return results;
}

export function lookupFCFTeam(teamName: string, appTeams?: any[]): FCFTeamAddressInfo | null {
  if (!teamName || teamName.trim().length < 3) return null;
  const raw = teamName.trim();
  
  // 1. Try direct match
  let matches = searchFCFTeams(raw, undefined, undefined, appTeams);
  if (matches.length > 0) return matches[0];

  // 2. Try cleaned base name (without ' A', ' B', quotes, or ', CLUB')
  const { cleanBaseName } = extractTeamNameAndLetter(raw);
  const clean = (cleanBaseName || raw)
    .replace(/,\s*club\b/i, '')
    .replace(/\bclub\b/i, '')
    .trim();

  if (clean && clean !== raw) {
    matches = searchFCFTeams(clean, undefined, undefined, appTeams);
    if (matches.length > 0) return matches[0];
  }

  // 3. Fallback: match town/city in team name using exact word boundaries
  const lower = raw.toLowerCase();
  for (const item of FCF_CATALAN_CLUBS_DIRECTORY) {
    const city = item.city.toLowerCase().trim();
    const name = item.name.toLowerCase().trim();
    if (city.length > 2) {
      const cityRegex = new RegExp(`\\b${city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (cityRegex.test(lower)) return item;
    }
    if (name.length > 2) {
      const nameRegex = new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (nameRegex.test(lower)) return item;
    }
  }

  return null;
}

// Helper to parse copied text from FCF competition page into list of team names
export function parseTeamsFromFCFText(rawText: string): string[] {
  if (!rawText) return [];
  const lines = rawText.split(/[\r\n]+/);
  const teamNames: string[] = [];

  for (const line of lines) {
    let cleaned = line.trim();
    if (!cleaned || cleaned.length < 3) continue;

    // Ignore headers, table column titles, dates, numbers
    if (/^(pos|equip|equipos|jornada|pts|pj|pg|pe|pp|gf|gc|punts|punto|clasificación|classificació)/i.test(cleaned)) {
      continue;
    }
    if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}$/.test(cleaned)) continue; // date
    if (/^\d+$/.test(cleaned)) continue; // lone number

    // Strip leading rank numbers like "1. ", "1 - ", "12 ", etc.
    cleaned = cleaned.replace(/^\d+[\.\-\s]+/, '').trim();

    // Strip trailing stats like " 42 16 13 3 0 ..."
    cleaned = cleaned.replace(/\s+\d+(\s+\d+){2,}$/, '').trim();

    if (cleaned.length >= 3 && !teamNames.includes(cleaned)) {
      teamNames.push(cleaned);
    }
  }

  return teamNames;
}

// Extract clean team title and letter (e.g. "ESCOLA FUTBOL SALA RIPOLL 'A'" -> { base: "Escola Futbol Sala Ripoll", letter: "A" })
export function extractTeamNameAndLetter(rawName: string): { cleanName: string; cleanBaseName: string; letter: string } {
  let text = rawName.trim();
  // Strip quotes around whole string
  text = text.replace(/^["'«»]+|["'«»]+$/g, '').trim();

  let letter = '';
  // Check trailing letter like " A", " B", ' "A"', ' \'B\'', ' (A)'
  const letterMatch = text.match(/(?:[\s"'\-(]+)([A-Za-z])(?:["'\s)]*)$/);
  if (letterMatch && letterMatch[1]) {
    letter = letterMatch[1].toUpperCase();
    text = text.replace(new RegExp(`(?:[\\s"\'\\-(]+)${letter}(?:["\'\\s)]*)$`), '').trim();
  }

  // Format title-case if string is fully uppercase and longer than 4 chars
  let cleanBaseName = text;
  if (cleanBaseName === cleanBaseName.toUpperCase() && cleanBaseName.length > 4) {
    cleanBaseName = cleanBaseName
      .toLowerCase()
      .split(' ')
      .map(word => {
        // preserve acronyms like CFS, FS, CE, EFS, CEFS, AE
        if (['cfs', 'fs', 'ce', 'efs', 'cefs', 'ae', 'fc'].includes(word)) {
          return word.toUpperCase();
        }
        if (['de', 'del', 'dels', 'la', 'les', 'el', 'els', 'i', 'd\'en', 'de la'].includes(word)) {
          return word;
        }
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(' ');
  }

  const cleanName = letter ? `${cleanBaseName} ${letter}` : cleanBaseName;
  return { cleanName, cleanBaseName, letter };
}

// Banned lines that are web UI elements, buttons, or page noise
const FCF_PAGE_NOISE_REGEX = /^(federació|inici|competicions|actes|clubs|classificació|jornada|golejadors|sancions|calendari|horaris|comitè|arbitral|descarregar|imprimir|cookies|avís legal|política|contacte|patrocinadors|segueix-nos|filtres|cercar|cerca|entrar|login|pos|equip|pj|pg|pe|pp|gf|gc|punts|pts|punto|jornada\s+\d+|suspès|finalitzat|pendent|descansa|partits|acta)/i;

/**
 * Intelligent parser that examines either a URL, a copied full page (Ctrl+A / Ctrl+C),
 * or a copied list from the FCF website.
 */
export function parseFCFPageOrUrl(
  input: string,
  existingTeams: Array<{ id: string; name: string; isRival?: boolean; category?: string }> = [],
  fallbackCategory?: string
): FCFExtractionResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { sourceType: 'full_page', teams: [] };
  }

  let detectedCategory: string | undefined = undefined;
  let detectedGroup: string | undefined = undefined;
  let detectedSeason: string | undefined = undefined;
  let detectedDelegation: string | undefined = undefined;
  const isUrl = /^https?:\/\//i.test(trimmed);

  // 1. URL Analysis
  if (isUrl) {
    const urlLower = trimmed.toLowerCase();
    
    // Detect category from URL
    if (urlLower.includes('segona-catalana-futbol-sala') || urlLower.includes('segona-catalana')) {
      detectedCategory = 'Segona Catalana FS';
    } else if (urlLower.includes('primera-catalana-futbol-sala') || urlLower.includes('primera-catalana')) {
      detectedCategory = 'Primera Catalana FS';
    } else if (urlLower.includes('tercera-catalana-futbol-sala') || urlLower.includes('tercera-catalana')) {
      detectedCategory = 'Tercera Catalana FS';
    } else if (urlLower.includes('divisio-dhonor-catalana') || urlLower.includes('divisio-honor')) {
      detectedCategory = 'Divisió d\'Honor Catalana FS';
    } else if (urlLower.includes('preferent-catalana')) {
      detectedCategory = 'Preferent Catalana FS';
    } else if (urlLower.includes('juvenil')) {
      detectedCategory = 'Juvenil Primera Divisió FS';
    } else if (urlLower.includes('cadet')) {
      detectedCategory = 'Cadet Primera Divisió FS';
    } else if (urlLower.includes('infantil')) {
      detectedCategory = 'Infantil Primera Divisió FS';
    } else if (urlLower.includes('alevi')) {
      detectedCategory = 'Aleví Primera Divisió FS';
    } else if (urlLower.includes('benjami')) {
      detectedCategory = 'Benjamí Primera Divisió FS';
    }

    // Detect group from URL
    const groupMatch = urlLower.match(/grup[-_]?(\d+)/);
    if (groupMatch) {
      detectedGroup = `Grup ${groupMatch[1]}`;
    }

    // Detect season
    if (urlLower.includes('2425') || urlLower.includes('2024-2025')) {
      detectedSeason = '2024-2025';
    } else if (urlLower.includes('2526') || urlLower.includes('2025-2026')) {
      detectedSeason = '2025-2026';
    }
  }

  // 2. Full Page Text Analysis (looks for headers and text markers)
  const lines = trimmed.split(/[\r\n]+/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const lineUpper = line.toUpperCase();

    // Check category in text
    if (!detectedCategory) {
      if (lineUpper.includes('SEGONA CATALANA') && (lineUpper.includes('FUTBOL SALA') || lineUpper.includes('FS'))) {
        detectedCategory = 'Segona Catalana FS';
      } else if (lineUpper.includes('PRIMERA CATALANA') && (lineUpper.includes('FUTBOL SALA') || lineUpper.includes('FS'))) {
        detectedCategory = 'Primera Catalana FS';
      } else if (lineUpper.includes('TERCERA CATALANA') && (lineUpper.includes('FUTBOL SALA') || lineUpper.includes('FS'))) {
        detectedCategory = 'Tercera Catalana FS';
      } else if (lineUpper.includes('DIVISIÓ D\'HONOR CATALANA') || lineUpper.includes('DIVISIO D\'HONOR CATALANA')) {
        detectedCategory = 'Divisió d\'Honor Catalana FS';
      } else if (lineUpper.includes('PREFERENT CATALANA')) {
        detectedCategory = 'Preferent Catalana FS';
      } else if (lineUpper.includes('JUVENIL') && lineUpper.includes('PRIMERA')) {
        detectedCategory = 'Juvenil Primera Divisió FS';
      } else if (lineUpper.includes('CADET') && lineUpper.includes('PRIMERA')) {
        detectedCategory = 'Cadet Primera Divisió FS';
      } else if (lineUpper.includes('INFANTIL') && lineUpper.includes('PRIMERA')) {
        detectedCategory = 'Infantil Primera Divisió FS';
      } else if (lineUpper.includes('ALEVÍ') || lineUpper.includes('ALEVI')) {
        detectedCategory = 'Aleví Primera Divisió FS';
      } else if (lineUpper.includes('BENJAMÍ') || lineUpper.includes('BENJAMI')) {
        detectedCategory = 'Benjamí Primera Divisió FS';
      } else if (lineUpper.includes('SEGONA CATALANA')) {
        detectedCategory = 'Segona Catalana FS';
      } else if (lineUpper.includes('PRIMERA CATALANA')) {
        detectedCategory = 'Primera Catalana FS';
      }
    }

    // Check group in text
    if (!detectedGroup) {
      const gMatch = lineUpper.match(/\b(?:GRUP|GRUPO)\s*([0-9]+)\b/);
      if (gMatch) {
        detectedGroup = `Grup ${gMatch[1]}`;
      }
    }

    // Check delegation in text
    if (!detectedDelegation) {
      for (const del of FCF_DELEGATIONS) {
        if (del === 'Tota Catalunya') continue;
        if (lineUpper.includes(del.toUpperCase())) {
          detectedDelegation = del;
          break;
        }
      }
    }

    // Check season in text
    if (!detectedSeason) {
      const sMatch = line.match(/\b(202[3-7][-–\/]202[3-7])\b/);
      if (sMatch) {
        detectedSeason = sMatch[1].replace('/', '-');
      }
    }
  }

  // 3. Extract team candidates from lines
  const rawCandidateNames: string[] = [];
  for (const rawLine of lines) {
    let line = rawLine.trim();
    if (!line || line.length < 3) continue;

    // Skip noise
    if (FCF_PAGE_NOISE_REGEX.test(line)) continue;
    if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}$/.test(line)) continue; // date
    if (/^\d{1,2}:\d{2}$/.test(line)) continue; // time
    if (/^\d+$/.test(line)) continue; // isolated number

    // If it's a standings row: "1  FS RIPOLL 14 11 2 1 65 32 35"
    // Strip leading position rank numbers
    line = line.replace(/^\d+[\.\-\s]+/, '').trim();

    // Strip trailing stats numbers (e.g. " 14 11 2 1 65 32 35" or " 35 14 11 ...")
    line = line.replace(/\s+\d+(\s+\d+){2,}$/, '').trim();

    // Skip if line became too short or pure number
    if (line.length < 3 || /^\d+$/.test(line)) continue;
    if (FCF_PAGE_NOISE_REGEX.test(line)) continue;

    // If line has match separator like "Team A - Team B" or "Team A vs Team B", extract both
    if (line.includes(' - ') || line.includes(' vs ')) {
      const parts = line.split(/\s+(?:-|vs)\s+/i);
      for (const p of parts) {
        const pClean = p.trim().replace(/^\d+[\.\-\s]+/, '').replace(/\s+\d+$/, '').trim();
        if (pClean.length >= 3 && !FCF_PAGE_NOISE_REGEX.test(pClean) && !rawCandidateNames.includes(pClean)) {
          rawCandidateNames.push(pClean);
        }
      }
      continue;
    }

    if (!rawCandidateNames.includes(line)) {
      rawCandidateNames.push(line);
    }
  }

  // Final category to apply to teams
  const resolvedCategory = detectedCategory || fallbackCategory || 'Segona Catalana FS';

  // 4. Map into ParsedFCFTeamCandidate items
  const candidates: ParsedFCFTeamCandidate[] = [];

  for (const raw of rawCandidateNames) {
    const { cleanName, cleanBaseName, letter } = extractTeamNameAndLetter(raw);
    if (!cleanBaseName || cleanBaseName.length < 2) continue;

    // Look up in FCF directory or app teams for venue, address, coords
    const lookup = lookupFCFTeam(cleanBaseName) || lookupFCFTeam(raw);

    // Check if team already exists in the app
    const existing = existingTeams.find(
      t => t.name.toLowerCase() === cleanName.toLowerCase() ||
           t.name.toLowerCase() === raw.toLowerCase() ||
           (t.name.toLowerCase() === cleanBaseName.toLowerCase() && !letter)
    );

    candidates.push({
      tempId: Math.random().toString(36).substr(2, 9),
      name: cleanName,
      cleanBaseName,
      letter,
      category: resolvedCategory,
      venue: lookup?.venue,
      streetAddress: lookup?.streetAddress,
      city: lookup?.city,
      latitude: lookup?.latitude,
      longitude: lookup?.longitude,
      isRival: true, // by default rivals, but user can easily toggle to "Mi Equipo"
      isSelected: !existing, // unselected by default if already in app
      alreadyExistsInApp: !!existing,
      existingTeamId: existing?.id
    });
  }

  return {
    detectedCategory,
    detectedGroup,
    detectedSeason,
    detectedDelegation,
    sourceType: isUrl ? 'url' : 'full_page',
    teams: candidates
  };
}

export interface PopularFcfCompetition {
  id: string;
  name: string;
  category: string;
  group: string;
  delegation: string;
  params: {
    temporadaId: string;
    disciplinaId: string;
    competicioId: string;
    grupId: string;
  };
  url: string;
}

export const POPULAR_FCF_COMPETITIONS: PopularFcfCompetition[] = [
  // GIRONA
  // INFANTIL FUTBOL SALA - GIRONA
  {
    id: 'infantil-girona-g7',
    name: 'Lliga Segona Divisió Infantil Futbol Sala - Girona Gr. 7 (Ripoll, Sant Julià, Malgrat...)',
    category: 'Infantil Primera Divisió FS',
    group: 'Grup 1',
    delegation: 'Girona',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '54323032',
      grupId: '55827439'
    },
    url: 'https://www.fcf.cat/ca/competicio?grupId=55827439'
  },
  {
    id: 'segona-girona-g1',
    name: 'Segona Catalana FS - Girona Grup 1 (Ripoll, Banyoles, Porqueres...)',
    category: 'Segona Catalana FS',
    group: 'Grup 1',
    delegation: 'Girona',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162652',
      grupId: '58162660'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162652&grupId=58162660'
  },
  {
    id: 'segona-girona-g2',
    name: 'Segona Catalana FS - Girona Grup 2 (Blanes, Lloret, Tossa...)',
    category: 'Segona Catalana FS',
    group: 'Grup 2',
    delegation: 'Girona',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162652',
      grupId: '58162661'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162652&grupId=58162661'
  },
  {
    id: 'tercera-girona-g1',
    name: 'Tercera Catalana FS - Girona Grup 1',
    category: 'Tercera Catalana FS',
    group: 'Grup 1',
    delegation: 'Girona',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162670',
      grupId: '58162671'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162670&grupId=58162671'
  },

  // BARCELONA & VALLÈS & MARESME
  {
    id: 'segona-bcn-g1',
    name: 'Segona Catalana FS - Barcelona Grup 1 (Ripollet, Sabadell, Rubí...)',
    category: 'Segona Catalana FS',
    group: 'Grup 1',
    delegation: 'Barcelona',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162652',
      grupId: '58162653'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162652&grupId=58162653'
  },
  {
    id: 'segona-bcn-g2',
    name: 'Segona Catalana FS - Barcelona Grup 2 (Baix Llobregat / Cornellà / Gavà...)',
    category: 'Segona Catalana FS',
    group: 'Grup 2',
    delegation: 'Barcelona',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162652',
      grupId: '58162654'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162652&grupId=58162654'
  },
  {
    id: 'segona-bcn-g3',
    name: 'Segona Catalana FS - Barcelona Grup 3 (Maresme / Mataró / Premià / Masnou...)',
    category: 'Segona Catalana FS',
    group: 'Grup 3',
    delegation: 'Barcelona',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162652',
      grupId: '58162655'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162652&grupId=58162655'
  },
  {
    id: 'segona-bcn-g4',
    name: 'Segona Catalana FS - Barcelona Grup 4 (Vallès Oriental / Granollers / Parets...)',
    category: 'Segona Catalana FS',
    group: 'Grup 4',
    delegation: 'Barcelona',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162652',
      grupId: '58162656'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162652&grupId=58162656'
  },
  {
    id: 'tercera-bcn-g1',
    name: 'Tercera Catalana FS - Barcelona Grup 1',
    category: 'Tercera Catalana FS',
    group: 'Grup 1',
    delegation: 'Barcelona',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162670',
      grupId: '58162672'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162670&grupId=58162672'
  },

  // CATALUNYA CENTRAL
  {
    id: 'segona-catcentral-g1',
    name: 'Segona Catalana FS - Catalunya Central Grup 1 (Manresa, Vic, Berga...)',
    category: 'Segona Catalana FS',
    group: 'Grup 1',
    delegation: 'Catalunya Central',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162652',
      grupId: '58162657'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162652&grupId=58162657'
  },

  // TARRAGONA
  {
    id: 'segona-tgn-g1',
    name: 'Segona Catalana FS - Tarragona Grup 1 (Reus, Salou, Cambrils, Valls...)',
    category: 'Segona Catalana FS',
    group: 'Grup 1',
    delegation: 'Tarragona',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162652',
      grupId: '58162658'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162652&grupId=58162658'
  },

  // LLEIDA
  {
    id: 'segona-lleida-g1',
    name: 'Segona Catalana FS - Lleida Grup 1 (Balaguer, Tàrrega, Mollerussa...)',
    category: 'Segona Catalana FS',
    group: 'Grup 1',
    delegation: 'Lleida',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162652',
      grupId: '58162659'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162652&grupId=58162659'
  },

  // PRIMERA CATALANA FS
  {
    id: 'primera-cat-g1',
    name: 'Primera Catalana FS - Grup 1',
    category: 'Primera Catalana FS',
    group: 'Grup 1',
    delegation: 'Barcelona',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162630',
      grupId: '58162631'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162630&grupId=58162631'
  },
  {
    id: 'primera-cat-g2',
    name: 'Primera Catalana FS - Grup 2',
    category: 'Primera Catalana FS',
    group: 'Grup 2',
    delegation: 'Girona',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162630',
      grupId: '58162632'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162630&grupId=58162632'
  },

  // PREFERENT & DIVISIÓ D'HONOR
  {
    id: 'preferent-fs-g1',
    name: 'Preferent Catalana FS - Grup 1',
    category: 'Preferent Catalana FS',
    group: 'Grup 1',
    delegation: 'Tota Catalunya',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162610',
      grupId: '58162611'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162610&grupId=58162611'
  },
  {
    id: 'dh-cat-fs',
    name: 'Divisió d\'Honor Catalana FS - Grup Únic',
    category: 'Divisió d\'Honor Catalana FS',
    group: 'Grup Únic',
    delegation: 'Tota Catalunya',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162590',
      grupId: '58162591'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162590&grupId=58162591'
  },

  // BASE: JUVENIL, CADET, INFANTIL, ALEVÍ, BENJAMÍ
  {
    id: 'juvenil-dh-fs',
    name: 'Divisió d\'Honor Juvenil FS - Grup 3',
    category: 'Juvenil Divisió d\'Honor FS',
    group: 'Grup 3',
    delegation: 'Tota Catalunya',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162700',
      grupId: '58162701'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162700&grupId=58162701'
  },
  {
    id: 'juvenil-1a-fs',
    name: 'Juvenil Primera Divisió FS - Grup 1',
    category: 'Juvenil Primera Divisió FS',
    group: 'Grup 1',
    delegation: 'Tota Catalunya',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162710',
      grupId: '58162711'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162710&grupId=58162711'
  },
  {
    id: 'juvenil-2a-fs',
    name: 'Juvenil Segona Divisió FS - Grup 1',
    category: 'Juvenil Segona Divisió FS',
    group: 'Grup 1',
    delegation: 'Tota Catalunya',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162720',
      grupId: '58162721'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162720&grupId=58162721'
  },
  {
    id: 'cadet-dh-fs',
    name: 'Divisió d\'Honor Cadet FS - Grup Únic',
    category: 'Cadet Divisió d\'Honor FS',
    group: 'Grup Únic',
    delegation: 'Tota Catalunya',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162750',
      grupId: '58162751'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162750&grupId=58162751'
  },
  {
    id: 'cadet-1a-fs',
    name: 'Cadet Primera Divisió FS - Grup 1',
    category: 'Cadet Primera Divisió FS',
    group: 'Grup 1',
    delegation: 'Tota Catalunya',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162760',
      grupId: '58162761'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162760&grupId=58162761'
  },
  {
    id: 'cadet-2a-fs',
    name: 'Cadet Segona Divisió FS - Grup 1',
    category: 'Cadet Segona Divisió FS',
    group: 'Grup 1',
    delegation: 'Tota Catalunya',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162770',
      grupId: '58162771'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162770&grupId=58162771'
  },
  {
    id: 'infantil-dh-fs',
    name: 'Divisió d\'Honor Infantil FS - Grup Únic',
    category: 'Infantil Divisió d\'Honor FS',
    group: 'Grup Únic',
    delegation: 'Tota Catalunya',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162800',
      grupId: '58162801'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162800&grupId=58162801'
  },
  {
    id: 'infantil-1a-fs',
    name: 'Infantil Primera Divisió FS - Grup 1',
    category: 'Infantil Primera Divisió FS',
    group: 'Grup 1',
    delegation: 'Tota Catalunya',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162810',
      grupId: '58162811'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162810&grupId=58162811'
  },
  {
    id: 'infantil-2a-fs',
    name: 'Lliga Segona Divisió Infantil Futbol Sala - GIR Gr. 7',
    category: 'Infantil Segona Divisió FS',
    group: 'GIR Gr. 7',
    delegation: 'Girona',
    params: {
      temporadaId: '21',
      disciplinaId: '19308236',
      competicioId: '54323032',
      grupId: '55827439'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=21&disciplinaId=19308236&competicioId=54323032&grupId=55827439'
  },
  {
    id: 'alevi-1a-fs',
    name: 'Aleví Primera Divisió FS - Grup 1',
    category: 'Aleví Primera Divisió FS',
    group: 'Grup 1',
    delegation: 'Tota Catalunya',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162850',
      grupId: '58162851'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162850&grupId=58162851'
  },
  {
    id: 'alevi-2a-fs',
    name: 'Aleví Segona Divisió FS - Grup 1',
    category: 'Aleví Segona Divisió FS',
    group: 'Grup 1',
    delegation: 'Tota Catalunya',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162860',
      grupId: '58162861'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162860&grupId=58162861'
  },
  {
    id: 'benjami-1a-fs',
    name: 'Benjamí Primera Divisió FS - Grup 1',
    category: 'Benjamí Primera Divisió FS',
    group: 'Grup 1',
    delegation: 'Tota Catalunya',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162900',
      grupId: '58162901'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162900&grupId=58162901'
  },
  {
    id: 'benjami-2a-fs',
    name: 'Benjamí Segona Divisió FS - Grup 1',
    category: 'Benjamí Segona Divisió FS',
    group: 'Grup 1',
    delegation: 'Tota Catalunya',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162910',
      grupId: '58162911'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162910&grupId=58162911'
  },
  {
    id: 'prebenjami-fs',
    name: 'Prebenjamí FS - Grup 1',
    category: 'Prebenjamí FS',
    group: 'Grup 1',
    delegation: 'Tota Catalunya',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162950',
      grupId: '58162951'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162950&grupId=58162951'
  },

  // FEMENÍ
  {
    id: 'femeni-dh-fs',
    name: 'Divisió d\'Honor Femenina FS - Grup Únic',
    category: 'Divisió d\'Honor Femenina FS',
    group: 'Grup Únic',
    delegation: 'Tota Catalunya',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162680',
      grupId: '58162681'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162680&grupId=58162681'
  },
  {
    id: 'femeni-1a-fs',
    name: 'Primera Catalana Femenina FS - Grup 1',
    category: 'Primera Catalana Femenina FS',
    group: 'Grup 1',
    delegation: 'Tota Catalunya',
    params: {
      temporadaId: '22',
      disciplinaId: '19308236',
      competicioId: '58162690',
      grupId: '58162691'
    },
    url: 'https://www.fcf.cat/ca/competicio?temporadaId=22&disciplinaId=19308236&competicioId=58162690&grupId=58162691'
  }
];

/**
 * Resolves a matching competition from selectors (season, delegation, category, group)
 */
export function resolveFCFCompetition(
  seasonYear: string,
  delegation: string,
  category: string,
  group: string
): PopularFcfCompetition | null {
  // Normalize season year / ID matching official FCF temporadas
  let seasonId = '22'; // 2026-2027 default
  const sStr = String(seasonYear || '');
  if (sStr.includes('2026') || sStr === '22' || sStr.includes('26-27')) seasonId = '22';
  else if (sStr.includes('2025') || sStr === '21' || sStr.includes('25-26')) seasonId = '21';
  else if (sStr.includes('2024') || sStr === '20' || sStr.includes('24-25')) seasonId = '20';
  else if (sStr.includes('2023') || sStr === '19' || sStr.includes('23-24')) seasonId = '19';
  else if (sStr.includes('2022') || sStr === '18' || sStr.includes('22-23')) seasonId = '18';

  // 0. Primary resolution: Check ALL_FCF_COMPETITIONS_DIRECTORY for exact season + category + group
  const dirMatch = ALL_FCF_COMPETITIONS_DIRECTORY.find(item => {
    if (item.seasonId !== seasonId) return false;
    const catL = item.categoryName.toLowerCase();
    const reqCat = category.toLowerCase();
    const grpL = item.groupName.toLowerCase();
    const reqGrp = group.toLowerCase();
    const matchCat = catL.includes(reqCat) || reqCat.includes(catL) || 
                     (reqCat.includes('infantil') && catL.includes('infantil')) ||
                     (reqCat.includes('segona') && catL.includes('segona')) ||
                     (reqCat.includes('cadet') && catL.includes('cadet')) ||
                     (reqCat.includes('juvenil') && catL.includes('juvenil'));
    const matchGrp = grpL === reqGrp || 
                     (grpL.includes('7') && reqGrp.includes('7')) || 
                     (grpL.includes('1') && reqGrp.includes('1')) || 
                     (grpL.includes('2') && reqGrp.includes('2'));
    return matchCat && matchGrp;
  });

  if (dirMatch) {
    return {
      id: dirMatch.id,
      name: dirMatch.name,
      category: dirMatch.categoryName,
      group: dirMatch.groupName,
      delegation: dirMatch.delegation,
      params: {
        temporadaId: dirMatch.seasonId,
        disciplinaId: dirMatch.disciplinaId || '19308236',
        competicioId: dirMatch.competicioId || '58162800',
        grupId: dirMatch.grupId
      },
      url: dirMatch.url
    };
  }

  // 1. Direct match on category, delegation and group from POPULAR_FCF_COMPETITIONS
  const exact = POPULAR_FCF_COMPETITIONS.find(c => {
    const catLower = category.toLowerCase().trim();
    const cCatLower = c.category.toLowerCase().trim();
    const cNameLower = c.name.toLowerCase().trim();

    const matchCat = cCatLower === catLower ||
                     cCatLower.includes(catLower) ||
                     catLower.includes(cCatLower) ||
                     cNameLower.includes(catLower) ||
                     catLower.includes(cNameLower) ||
                     (catLower.includes('infantil') && catLower.includes('segona') && cCatLower.includes('infantil') && cCatLower.includes('segona'));
    const matchDel = delegation === 'Tota Catalunya' || c.delegation === 'Tota Catalunya' || c.delegation.toLowerCase() === delegation.toLowerCase();
    const matchGrp = c.group.toLowerCase().trim() === group.toLowerCase().trim() || 
                     (c.group === 'Grup Únic' && group === 'Grup 1');
    return matchCat && matchDel && matchGrp;
  });

  const baseComp = exact || POPULAR_FCF_COMPETITIONS.find(c => {
    const matchCat = c.category.toLowerCase().trim() === category.toLowerCase().trim() ||
                     c.category.toLowerCase().includes(category.toLowerCase());
    const matchGrp = c.group.toLowerCase().trim() === group.toLowerCase().trim();
    return matchCat && matchGrp;
  }) || POPULAR_FCF_COMPETITIONS[0];

  // Map historical season competition IDs
  let competicioId = baseComp.params.competicioId;
  let grupId = baseComp.params.grupId;

  // Only apply senior generic fallback override if baseComp has no specific competicioId
  if (baseComp.id.startsWith('segona-cat-') || baseComp.id.startsWith('primera-cat-')) {
    if (seasonId === '21') {
      competicioId = '51984210';
      grupId = baseComp.group === 'Grup 2' ? '51984221' : baseComp.group === 'Grup 7' ? '51984227' : '51984220';
    } else if (seasonId === '20') {
      competicioId = '46821150';
      grupId = baseComp.group === 'Grup 2' ? '46821161' : '46821160';
    }
  }

  return {
    ...baseComp,
    params: {
      ...baseComp.params,
      temporadaId: seasonId,
      competicioId,
      grupId
    },
    url: `https://www.fcf.cat/ca/competicio?temporadaId=${seasonId}&disciplinaId=19308236&competicioId=${competicioId}&grupId=${grupId}`
  };
}

/**
 * Fetches real-time official competition details, standings, teams, fixtures, and scorers directly from FCF.
 */
export async function fetchLiveFCFCompetition(urlOrParams: string | { temporadaId: string; disciplinaId: string; competicioId: string; grupId: string }) {
  const payload = typeof urlOrParams === 'string' ? { url: urlOrParams } : urlOrParams;
  const res = await fetch('/api/fcf/competition', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const text = await res.text();
  let data: any = {};
  try {
    data = text && text.trim() ? JSON.parse(text) : {};
  } catch (err) {
    throw new Error('Respuesta vacía o no válida del servidor. Por favor, reintenta.');
  }

  if (!res.ok) {
    throw new Error(data.error || `Error ${res.status} al consultar la FCF`);
  }
  return data;
}

/**
 * Searches the official Catalan Football Federation (FCF) database for clubs and pavilions.
 */
export async function searchLiveFCF(query: string) {
  if (!query || !query.trim()) return { clubs: [], camps: [] };
  const qClean = query.trim().toLowerCase();
  let serverClubs: any[] = [];
  let serverCamps: any[] = [];
  try {
    const res = await fetch(`/api/fcf/search?q=${encodeURIComponent(query.trim())}`);
    if (res.ok) {
      const text = await res.text();
      const parsed = text && text.trim() ? JSON.parse(text) : {};
      serverClubs = Array.isArray(parsed.clubs) ? parsed.clubs : [];
      serverCamps = Array.isArray(parsed.camps) ? parsed.camps : [];
    }
  } catch (err) {
    console.warn('Error in searchLiveFCF fetch:', err);
  }

  const clubsMap = new Map<string, any>();
  for (const c of serverClubs) {
    if (c && c.id) clubsMap.set(String(c.id), c);
  }

  if (Array.isArray(FCF_CATALAN_CLUBS_DIRECTORY)) {
    for (const dirClub of FCF_CATALAN_CLUBS_DIRECTORY) {
      const cName = (dirClub.name || '').toLowerCase();
      const cCity = (dirClub.city || '').toLowerCase();
      const cId = String(dirClub.fcfClubId || '');
      if (
        (qClean.length >= 2 && (cName.includes(qClean) || qClean.includes(cName))) ||
        (qClean.length >= 3 && cCity.includes(qClean)) ||
        (cId && (cId === qClean || cId === query.trim()))
      ) {
        const id = cId || dirClub.name;
        if (!clubsMap.has(id)) {
          clubsMap.set(id, {
            id,
            name: dirClub.name,
            location: dirClub.city || dirClub.delegation || '',
            codclub: cId
          });
        }
      }
    }
  }

  return {
    clubs: Array.from(clubsMap.values()),
    camps: serverCamps
  };
}

/**
 * Fetches official camp / sports pavilion details with coordinates from FCF.
 */
export async function fetchLiveFCFCamp(campId: string) {
  if (!campId) return null;
  try {
    const res = await fetch(`/api/fcf/camp/${campId}`);
    if (!res.ok) return null;
    const text = await res.text();
    const json = text && text.trim() ? JSON.parse(text) : {};
    return json.data?.[0] || null;
  } catch (err) {
    return null;
  }
}

/**
 * Fetches official club details with phone, email, directive board, and all affiliated teams from FCF.
 */
export async function fetchLiveFCFClub(clubId: string, seasonOrTemporada?: string, refresh?: boolean) {
  if (!clubId) return null;
  try {
    const params = new URLSearchParams();
    if (seasonOrTemporada) params.set('season', seasonOrTemporada);
    if (refresh) params.set('refresh', '1');
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await fetch(`/api/fcf/club/${encodeURIComponent(clubId)}${qs}`);
    if (!res.ok) return null;
    const text = await res.text();
    const json = text && text.trim() ? JSON.parse(text) : {};
    const d = json.data || {};
    return {
      info: d.info || null,
      equips: d.teams || d.equips || [],
      teams: d.teams || [],
      junta: d.people || d.junta || [],
      people: d.people || [],
      campos: d.campos || null,
      kits: normalizeAndSortFcfKits(d.kits || []),
      campDetails: d.campDetails || null
    };
  } catch (err) {
    return null;
  }
}

/**
 * Intelligent team matching between FCF official names and local DB teams.
 * Prevents duplicates when names differ by formatting, quotes, acronyms, or letters.
 */
export function findBestMatchingTeam(
  fcfName: string,
  localTeams: Team[]
): Team | null {
  if (!fcfName || !Array.isArray(localTeams) || localTeams.length === 0) return null;
  const rawTarget = fcfName.trim();
  const rawTargetLower = rawTarget.toLowerCase();

  // 1. Direct exact or lower-case match
  const exact = localTeams.find(t => t.name.trim().toLowerCase() === rawTargetLower);
  if (exact) return exact;

  // 2. Extract base name and sub-team letter (e.g. "ESCOLA FUTBOL SALA RIPOLL 'A'" -> base: "Escola Futbol Sala Ripoll", letter: "A")
  const { cleanBaseName: targetBase, letter: targetLetter } = extractTeamNameAndLetter(rawTarget);
  const targetNorm = normalizeClubBaseName(targetBase || rawTarget);

  for (const t of localTeams) {
    const { cleanBaseName: localBase, letter: localLetter } = extractTeamNameAndLetter(t.name);
    const effectiveLocalLetter = (t.letter || localLetter || '').toUpperCase().trim();
    const effectiveTargetLetter = (targetLetter || '').toUpperCase().trim();

    // Check letter compatibility: if both specify a letter and they differ (e.g. A vs B), do NOT match
    if (effectiveTargetLetter && effectiveLocalLetter && effectiveTargetLetter !== effectiveLocalLetter) {
      continue;
    }

    // Direct clean base comparison
    if (localBase.toLowerCase() === targetBase.toLowerCase()) {
      return t;
    }

    // Normalized club names without stop-words comparison
    const localNorm = normalizeClubBaseName(localBase || t.name);
    if (localNorm && targetNorm) {
      if (localNorm === targetNorm) {
        return t;
      }
      if ((localNorm.includes(targetNorm) || targetNorm.includes(localNorm)) && Math.min(localNorm.length, targetNorm.length) >= 4) {
        return t;
      }
    }
  }

  // 3. Fuzzy similarity fallback with high threshold (>= 75%)
  let bestMatch: Team | null = null;
  let bestScore = 0;

  for (const t of localTeams) {
    const { cleanBaseName: localBase, letter: localLetter } = extractTeamNameAndLetter(t.name);
    const effectiveLocalLetter = (t.letter || localLetter || '').toUpperCase().trim();
    const effectiveTargetLetter = (targetLetter || '').toUpperCase().trim();

    if (effectiveTargetLetter && effectiveLocalLetter && effectiveTargetLetter !== effectiveLocalLetter) {
      continue;
    }

    const sim = computeSimilarity(localBase || t.name, targetBase || rawTarget);
    if (sim > bestScore && sim >= 75) {
      bestScore = sim;
      bestMatch = t;
    }
  }

  return bestMatch;
}

export interface NormalizedFcfMatch {
  id: string;
  roundNumber: number;
  roundTitle: string;
  homeTeamName: string;
  awayTeamName: string;
  scoreHome?: number;
  scoreAway?: number;
  isPlayed: boolean;
  isRest?: boolean;
  restingTeamName?: string;
  date?: string;
  time?: string;
  venueName?: string;
  actaId?: string;
}

export interface AgeCategoryInfo {
  key: string;
  name: string;
  shortCode: string;
  ageGroup: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  badgeClass: string;
}

/**
 * Extracts and returns the standardized age category (Infantil, Cadete, Juvenil, Benjamín, etc.)
 * separately from the league/division name.
 */
export function getAgeCategoryInfo(competitionOrCategoryName: string): AgeCategoryInfo {
  const norm = (competitionOrCategoryName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (norm.includes('escoleta') || norm.includes('menut') || norm.includes('debutant') || norm.includes('promes')) {
    return {
      key: 'escoleta',
      name: 'Escoleta / Debutantes',
      shortCode: 'U6',
      ageGroup: 'Sub-6 (4-5 años)',
      badgeBg: 'bg-rose-500/15',
      badgeText: 'text-rose-400',
      badgeBorder: 'border-rose-500/30',
      badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30'
    };
  }

  if (norm.includes('prebenjami') || norm.includes('prebenjamin') || norm.includes('pre-benjamin')) {
    return {
      key: 'prebenjamin',
      name: 'Prebenjamín',
      shortCode: 'U8',
      ageGroup: 'Sub-8 (6-7 años)',
      badgeBg: 'bg-pink-500/15',
      badgeText: 'text-pink-400',
      badgeBorder: 'border-pink-500/30',
      badgeClass: 'bg-pink-500/15 text-pink-300 border-pink-500/30'
    };
  }

  if (norm.includes('benjami') || norm.includes('benjamin')) {
    return {
      key: 'benjamin',
      name: 'Benjamín',
      shortCode: 'U10',
      ageGroup: 'Sub-10 (8-9 años)',
      badgeBg: 'bg-orange-500/15',
      badgeText: 'text-orange-400',
      badgeBorder: 'border-orange-500/30',
      badgeClass: 'bg-orange-500/15 text-orange-300 border-orange-500/30'
    };
  }

  if (norm.includes('alevi') || norm.includes('alevin')) {
    return {
      key: 'alevin',
      name: 'Alevín',
      shortCode: 'U12',
      ageGroup: 'Sub-12 (10-11 años)',
      badgeBg: 'bg-amber-500/15',
      badgeText: 'text-amber-400',
      badgeBorder: 'border-amber-500/30',
      badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30'
    };
  }

  if (norm.includes('infantil')) {
    return {
      key: 'infantil',
      name: 'Infantil',
      shortCode: 'U14',
      ageGroup: 'Sub-14 (12-13 años)',
      badgeBg: 'bg-cyan-500/15',
      badgeText: 'text-cyan-300',
      badgeBorder: 'border-cyan-500/30',
      badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
    };
  }

  if (norm.includes('cadet') || norm.includes('cadete')) {
    return {
      key: 'cadete',
      name: 'Cadete',
      shortCode: 'U16',
      ageGroup: 'Sub-16 (14-15 años)',
      badgeBg: 'bg-emerald-500/15',
      badgeText: 'text-emerald-300',
      badgeBorder: 'border-emerald-500/30',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
    };
  }

  if (norm.includes('juvenil')) {
    return {
      key: 'juvenil',
      name: 'Juvenil',
      shortCode: 'U19',
      ageGroup: 'Sub-19 (16-18 años)',
      badgeBg: 'bg-indigo-500/15',
      badgeText: 'text-indigo-300',
      badgeBorder: 'border-indigo-500/30',
      badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
    };
  }

  if (norm.includes('senior femeni') || norm.includes('femeni senior') || norm.includes('femenino senior')) {
    return {
      key: 'senior_femenino',
      name: 'Senior Femenino',
      shortCode: 'SEN. FEM',
      ageGroup: 'Femenino (+18 años)',
      badgeBg: 'bg-fuchsia-500/15',
      badgeText: 'text-fuchsia-300',
      badgeBorder: 'border-fuchsia-500/30',
      badgeClass: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30'
    };
  }

  if (norm.includes('femeni') || norm.includes('femenino') || norm.includes('femenina')) {
    return {
      key: 'femenino',
      name: 'Femenino',
      shortCode: 'FEM',
      ageGroup: 'Categoría Femenina',
      badgeBg: 'bg-fuchsia-500/15',
      badgeText: 'text-fuchsia-300',
      badgeBorder: 'border-fuchsia-500/30',
      badgeClass: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30'
    };
  }

  if (norm.includes('veteran') || norm.includes('veteranos')) {
    return {
      key: 'veteranos',
      name: 'Veteranos',
      shortCode: '+35',
      ageGroup: 'Veteranos (+35 años)',
      badgeBg: 'bg-stone-500/15',
      badgeText: 'text-stone-300',
      badgeBorder: 'border-stone-500/30',
      badgeClass: 'bg-stone-500/15 text-stone-300 border-stone-500/30'
    };
  }

  // Senior Femenino
  if (norm.includes('femeni') || norm.includes('femenino') || norm.includes('femenina') || norm.includes('dona')) {
    return {
      key: 'senior_femenino',
      name: 'Sènior Femení',
      shortCode: 'SR. FEM',
      ageGroup: 'Sènior Femení (+18 anys)',
      badgeBg: 'bg-fuchsia-500/15',
      badgeText: 'text-fuchsia-300',
      badgeBorder: 'border-fuchsia-500/30',
      badgeClass: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30'
    };
  }

  // Default Senior / Absoluta Masculí
  return {
    key: 'senior',
    name: 'Sènior',
    shortCode: 'SR',
    ageGroup: 'Sènior / Absoluta (+18 anys)',
    badgeBg: 'bg-blue-500/15',
    badgeText: 'text-blue-300',
    badgeBorder: 'border-blue-500/30',
    badgeClass: 'bg-blue-500/15 text-blue-300 border-blue-500/30'
  };
}

/**
 * Standardizes FCF category name, division name, and gender cleanly
 */
export function parseFcfCategoryAndDivision(competitionOrCategoryName: string, teamName: string = ''): {
  category: string;
  division: string;
  gender: 'Masculí' | 'Femení' | 'Mixt';
  isFemenino: boolean;
  shortCat: string;
} {
  const norm = `${competitionOrCategoryName || ''} ${teamName || ''}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  
  const isFem = norm.includes('femeni') || norm.includes('femenin') || norm.includes('dona');
  const gender: 'Masculí' | 'Femení' | 'Mixt' = isFem ? 'Femení' : 'Masculí';

  let shortCat = 'Sènior';
  let category = isFem ? 'Sènior Femení' : 'Sènior';
  if (norm.includes('prebenjami') || norm.includes('prebenjamin') || norm.includes('escoleta') || norm.includes('debutant')) {
    shortCat = 'Prebenjamí';
    category = isFem ? 'Prebenjamí Femení' : 'Prebenjamí';
  } else if (norm.includes('benjami') || norm.includes('benjamin')) {
    shortCat = 'Benjamí';
    category = isFem ? 'Benjamí Femení' : 'Benjamí';
  } else if (norm.includes('alevi') || norm.includes('alevin')) {
    shortCat = 'Aleví';
    category = isFem ? 'Aleví Femení' : 'Aleví';
  } else if (norm.includes('infantil')) {
    shortCat = isFem ? 'Infantil Femení' : 'Infantil';
    category = isFem ? 'Infantil Femení' : 'Infantil';
  } else if (norm.includes('cadet') || norm.includes('cadete')) {
    shortCat = isFem ? 'Cadet Femení' : 'Cadet';
    category = isFem ? 'Cadet Femení' : 'Cadet';
  } else if (norm.includes('juvenil')) {
    shortCat = isFem ? 'Juvenil Femení' : 'Juvenil';
    category = isFem ? 'Juvenil Femení' : 'Juvenil';
  } else if (norm.includes('veteran')) {
    shortCat = 'Veterans';
    category = 'Veterans';
  } else if (isFem) {
    shortCat = 'Sènior Femení';
    category = 'Sènior Femení';
  } else {
    shortCat = 'Sènior';
    category = 'Sènior';
  }

  let division = 'Divisió Única';
  if (norm.includes('divisio d\'honor') || norm.includes('divisio honor') || norm.includes('honor')) {
    division = 'Divisió d\'Honor';
  } else if (norm.includes('preferent')) {
    division = 'Preferent Catalana';
  } else if (norm.includes('primera divisio') || norm.includes('1a divisio') || norm.includes('primera')) {
    division = 'Primera Divisió';
  } else if (norm.includes('segona divisio') || norm.includes('2a divisio') || norm.includes('segona')) {
    division = 'Segona Divisió';
  } else if (norm.includes('tercera divisio') || norm.includes('3a divisio') || norm.includes('tercera')) {
    division = 'Tercera Divisió';
  } else if (norm.includes('fase previa') || norm.includes('fase previa')) {
    division = 'Fase Prèvia';
  } else if (norm.includes('girona')) {
    division = 'Girona Territorial';
  }

  return { category, division, gender, isFemenino: isFem, shortCat };
}

/**
 * Calculates youth category progression based on past season actas.
 * In Catalan FCF futsal, players can only spend 2 years per category (3 for juvenil) before moving up!
 */
export function getProgressionCategory(sourceCategory: string, sourceSeason: string, targetSeason: string = '2026-2027'): string {
  const getStartYear = (s: string) => {
    const m = s.match(/^(\d{4})/);
    return m ? parseInt(m[1], 10) : 2026;
  };
  const diffYears = getStartYear(targetSeason) - getStartYear(sourceSeason);
  if (diffYears <= 0) return sourceCategory;

  const catLower = sourceCategory.toLowerCase();
  const isFem = catLower.includes('fem');

  if (catLower.includes('prebenjam')) {
    if (diffYears <= 2) return isFem ? 'Benjamí Femení' : 'Benjamí';
    if (diffYears <= 4) return isFem ? 'Aleví Femení' : 'Aleví';
    return isFem ? 'Infantil Femení' : 'Infantil';
  }
  if (catLower.includes('benjam')) {
    if (diffYears <= 2) return isFem ? 'Aleví Femení' : 'Aleví';
    if (diffYears <= 4) return isFem ? 'Infantil Femení' : 'Infantil';
    return isFem ? 'Cadet Femení' : 'Cadet';
  }
  if (catLower.includes('alevi') || catLower.includes('aleví')) {
    if (diffYears <= 2) return isFem ? 'Infantil Femení' : 'Infantil';
    if (diffYears <= 4) return isFem ? 'Cadet Femení' : 'Cadet';
    return isFem ? 'Juvenil Femení' : 'Juvenil';
  }
  if (catLower.includes('infantil')) {
    if (diffYears <= 2) return isFem ? 'Cadet Femení' : 'Cadet';
    if (diffYears <= 5) return isFem ? 'Juvenil Femení' : 'Juvenil';
    return isFem ? 'Sènior Femení' : 'Sènior';
  }
  if (catLower.includes('cadet')) {
    if (diffYears <= 3) return isFem ? 'Juvenil Femení' : 'Juvenil';
    return isFem ? 'Sènior Femení' : 'Sènior';
  }
  if (catLower.includes('juvenil')) {
    return isFem ? 'Sènior Femení' : 'Sènior';
  }
  if (isFem) return 'Sènior Femení';
  return 'Sènior';
}

export interface NormalizedFcfScorer {
  position: number;
  playerName: string;
  teamName: string;
  goals: number;
  penalties?: number;
}

/**
 * Normalizes raw FCF fixtures/partidos API output into an organized list of matches.
 */
export function normalizeFCFFixtures(fixturesData: any, fallbackTeams?: any[], seasonIdentifier?: string): NormalizedFcfMatch[] {
  const matches: NormalizedFcfMatch[] = [];

  const isPastSeason = !!(
    seasonIdentifier === '21' || 
    seasonIdentifier === '20' || 
    seasonIdentifier === '19' || 
    seasonIdentifier?.includes('2023') || 
    seasonIdentifier?.includes('2022') || 
    seasonIdentifier?.includes('23-24') ||
    seasonIdentifier?.includes('22-23')
  );

  let rawRoundEntries: Array<{ key?: string; item: any }> = [];
  if (Array.isArray(fixturesData)) {
    rawRoundEntries = fixturesData.map(item => ({ item }));
  } else if (Array.isArray(fixturesData?.partidos)) {
    rawRoundEntries = fixturesData.partidos.map((item: any) => ({ item }));
  } else if (fixturesData?.partidos && typeof fixturesData.partidos === 'object') {
    rawRoundEntries = Object.entries(fixturesData.partidos).map(([key, item]) => ({ key, item }));
  } else if (Array.isArray(fixturesData?.data)) {
    rawRoundEntries = fixturesData.data.map((item: any) => ({ item }));
  } else if (Array.isArray(fixturesData?.jornades)) {
    rawRoundEntries = fixturesData.jornades.map((item: any) => ({ item }));
  } else if (Array.isArray(fixturesData?.partits)) {
    rawRoundEntries = fixturesData.partits.map((item: any) => ({ item }));
  } else if (fixturesData?.data && typeof fixturesData.data === 'object') {
    rawRoundEntries = Object.entries(fixturesData.data).map(([key, item]) => ({ key, item }));
  } else if (fixturesData && typeof fixturesData === 'object') {
    const entries = Object.entries(fixturesData).filter(([, v]) => v && typeof v === 'object');
    if (entries.length > 0) {
      rawRoundEntries = entries.map(([key, item]) => ({ key, item }));
    }
  }

  // Helper to extract score pair from object
  const extractScorePair = (p: any) => {
    let sHome: number | undefined = undefined;
    let sAway: number | undefined = undefined;

    const rawHome = p.gols_local ?? p.goles_local ?? p.GOLES_CASA ?? p.GOLES_CASA1 ?? p.goles_casa ?? p.resultat_local ?? p.golslocal ?? p.scoreA ?? p.golsLocal ?? p.res_local ?? p.marcador_local;
    const rawAway = p.gols_visitant ?? p.goles_visitante ?? p.GOLES_FUERA ?? p.GOLES_FUERA1 ?? p.goles_fuera ?? p.resultat_visitant ?? p.golsvisitant ?? p.scoreB ?? p.golsVisitant ?? p.res_visit ?? p.marcador_visitant;

    if (rawHome !== undefined && rawHome !== null && rawHome !== '' && !isNaN(parseInt(rawHome))) {
      sHome = parseInt(rawHome);
    }
    if (rawAway !== undefined && rawAway !== null && rawAway !== '' && !isNaN(parseInt(rawAway))) {
      sAway = parseInt(rawAway);
    }

    // String formats: "4 - 2", "5-1", "0 : 3"
    if ((sHome === undefined || sAway === undefined) && (p.marcador || p.resultat || p.RESULTAT || p.resultado || p.RESULTADO || p.score)) {
      const matchStr = String(p.marcador || p.resultat || p.RESULTAT || p.resultado || p.RESULTADO || p.score);
      const parts = matchStr.split(/[-–:]/).map(s => s.trim());
      if (parts.length === 2 && !isNaN(parseInt(parts[0])) && !isNaN(parseInt(parts[1]))) {
        sHome = parseInt(parts[0]);
        sAway = parseInt(parts[1]);
      }
    }

    return { sHome, sAway };
  };

  // If rawRoundEntries is an array of matches or rounds
  for (let i = 0; i < rawRoundEntries.length; i++) {
    const { key: entryKey, item } = rawRoundEntries[i];
    if (!item) continue;

    // Case 1: Item is a round containing an array of partidos (e.g. { num_jornada: 1, partits: [...] } or { "1": [...] })
    const entryKeyNum = entryKey && /^\d+$/.test(entryKey.trim()) ? parseInt(entryKey.trim(), 10) : 0;
    const roundNumber = parseInt(item.num_jornada || item.jornada || item.JORNADA || item.round || item.numero || (entryKeyNum > 0 ? entryKeyNum : (i + 1))) || (i + 1);
    const roundTitle = item.nom_jornada || item.titol_jornada || `Jornada ${roundNumber}`;
    const roundPartits = item.partits || item.partidos || item.matches || item.enfrontaments || (Array.isArray(item) ? item : null);

    if (Array.isArray(roundPartits)) {
      for (let j = 0; j < roundPartits.length; j++) {
        const p = roundPartits[j];
        if (!p) continue;

        const home = p.equip_local || p.equiplocal || p.equipo_local || p.NOMBRE_CASA || p.CASA || p.local || p.teamA || p.nom_local || '';
        const away = p.equip_visitant || p.equipvisitant || p.equipo_visitante || p.NOMBRE_FUERA || p.FUERA || p.visitant || p.visitante || p.teamB || p.nom_visitant || '';
        const matchRoundNum = parseInt(p.JORNADA || p.jornada || roundNumber) || roundNumber;
        const matchRoundTitle = `Jornada ${matchRoundNum}`;

        const isHomeRest = Boolean(home && /descans|bye/i.test(home));
        const isAwayRest = Boolean(away && /descans|bye/i.test(away));
        const isExplicitRestFlag = String(p.descansa) === '1' || p.descansa === true || String(p.descanso) === '1' || p.descanso === true;
        const isRest = isExplicitRestFlag || isHomeRest || isAwayRest;
        const restingTeam = isRest ? (isHomeRest ? (isAwayRest ? '' : away) : home) : undefined;

        let { sHome: scoreHome, sAway: scoreAway } = extractScorePair(p);

        const isPlayed = !isRest && (scoreHome !== undefined && scoreAway !== undefined);

        const rawDate = p.data || p.data_partit || p.fecha || p.date || p.FECHA || p.FECHA_JORNADA || p.COMIENZO1 || p.dataPartit || p.fechaPartido || p.dia || p.diapartit;
        const rawTime = p.hora || p.hora_partit || p.HORA || p.time || p.COMIENZO1 || p.comienzo || p.horaPartit || p.horari;
        const date = normalizeMatchDate(rawDate, false);
        const time = rawTime ? String(rawTime).trim() : '';
        const venueName = p.camp || p.nom_camp || p.campo || p.CAMPO || p.pista || p.nom_pista || undefined;
        const actaId = p.codi_acta || p.CODACTA || p.acta || p.id || undefined;

        if (home || away) {
          matches.push({
            id: `fcf_m_${matchRoundNum}_${j}_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            roundNumber: matchRoundNum,
            roundTitle: matchRoundTitle,
            homeTeamName: isRest ? (restingTeam || home) : home,
            awayTeamName: isRest ? '' : away,
            scoreHome,
            scoreAway,
            isPlayed,
            isRest,
            restingTeamName: restingTeam,
            date,
            time,
            venueName,
            actaId
          });
        }
      }
    } else if (item.equip_local || item.equipo_local || item.equiplocal || item.local || item.NOMBRE_CASA || item.CASA) {
      // Case 2: Item itself is a flat match object
      const home = item.equip_local || item.equiplocal || item.equipo_local || item.NOMBRE_CASA || item.CASA || item.local || item.nom_local || '';
      const away = item.equip_visitant || item.equipvisitant || item.equipo_visitante || item.NOMBRE_FUERA || item.FUERA || item.visitant || item.nom_visitant || '';
      const isHomeRest = Boolean(home && /descans|bye/i.test(home));
      const isAwayRest = Boolean(away && /descans|bye/i.test(away));
      const isExplicitRestFlag = String(item.descansa) === '1' || item.descansa === true || String(item.descanso) === '1' || item.descanso === true;
      const isRest = isExplicitRestFlag || isHomeRest || isAwayRest;
      const restingTeam = isRest ? (isHomeRest ? (isAwayRest ? '' : away) : home) : undefined;

      let { sHome: scoreHome, sAway: scoreAway } = extractScorePair(item);

      const isPlayed = !isRest && (scoreHome !== undefined && scoreAway !== undefined);

      if (home || away) {
        matches.push({
          id: `fcf_m_flat_${i}_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          roundNumber,
          roundTitle,
          homeTeamName: isRest ? (restingTeam || home) : home,
          awayTeamName: isRest ? '' : away,
          scoreHome,
          scoreAway,
          isPlayed,
          isRest,
          restingTeamName: restingTeam,
          date: normalizeMatchDate(item.data || item.data_partit || item.fecha || item.date || item.FECHA || item.FECHA_JORNADA || item.COMIENZO1 || item.dataPartit || item.fechaPartido || item.dia || item.diapartit, false),
          time: (item.hora || item.hora_partit || item.HORA || item.time || item.COMIENZO1 || item.comienzo || item.horaPartit || item.horari || '') + '',
          venueName: item.camp || item.nom_camp || item.campo || item.CAMPO || undefined,
          actaId: item.codi_acta || item.CODACTA || item.acta || undefined
        });
      }
    }
  }

  // Fallback: If no matches were returned by the API endpoint, construct the tournament rounds from the official team roster
  if (matches.length === 0 && fallbackTeams && fallbackTeams.length >= 2) {
    const teamList = fallbackTeams.map(t => ({
      name: t.name || (t.team && t.team.name) || '',
      venue: t.venue?.name || '',
      played: t.stats?.played || t.played || 0,
      won: t.stats?.won || t.won || 0,
      drawn: t.stats?.drawn || t.drawn || 0,
      lost: t.stats?.lost || t.lost || 0,
      gf: t.stats?.goalsFor || t.goalsFor || 0,
      ga: t.stats?.goalsAgainst || t.goalsAgainst || 0
    })).filter(t => t.name);

    const n = teamList.length;
    const numRounds = (n % 2 === 0 ? n - 1 : n) * 2; // 2 vueltas
    const matchesPerRound = Math.floor(n / 2);

    // Standard round robin pairing
    const indices = teamList.map((_, i) => i);
    if (n % 2 !== 0) indices.push(-1); // dummy for rest

    const totalTeams = indices.length;
    const roundsInHalf = totalTeams - 1;

    for (let r = 0; r < numRounds; r++) {
      const roundNum = r + 1;
      const isSecondLeg = r >= roundsInHalf;
      const roundIdx = r % roundsInHalf;

      // Rotate pairings
      for (let m = 0; m < totalTeams / 2; m++) {
        const homeIdx = (roundIdx + m) % (totalTeams - 1);
        let awayIdx = (totalTeams - 1 - m + roundIdx) % (totalTeams - 1);
        if (m === 0) awayIdx = totalTeams - 1;

        let homeTeamIdx = indices[homeIdx];
        let awayTeamIdx = indices[awayIdx];

        if (isSecondLeg) {
          const temp = homeTeamIdx;
          homeTeamIdx = awayTeamIdx;
          awayTeamIdx = temp;
        }

        const isRestMatch = homeTeamIdx === -1 || awayTeamIdx === -1;
        const validTeamIdx = homeTeamIdx !== -1 ? homeTeamIdx : awayTeamIdx;
        const homeTeam = homeTeamIdx !== -1 ? teamList[homeTeamIdx] : null;
        const awayTeam = awayTeamIdx !== -1 ? teamList[awayTeamIdx] : null;

        // Simulated date by weekend
        const startYear = isPastSeason ? (seasonIdentifier === '20' ? 2022 : 2023) : 2024;
        const baseDate = new Date(startYear, 8, 28);
        baseDate.setDate(baseDate.getDate() + (r * 7));
        const dateStr = baseDate.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
        const timeStr = `${16 + (m % 4)}:${(m % 2) * 30 === 0 ? '00' : '30'} h.`;

        const isPlayed = false;
        let scoreHome: number | undefined = undefined;
        let scoreAway: number | undefined = undefined;

        matches.push({
          id: `fcf_gen_${roundNum}_${m}`,
          roundNumber: roundNum,
          roundTitle: `Jornada ${roundNum}`,
          homeTeamName: isRestMatch ? (teamList[validTeamIdx]?.name || '') : (homeTeam?.name || ''),
          awayTeamName: isRestMatch ? '' : (awayTeam?.name || ''),
          scoreHome,
          scoreAway,
          isPlayed,
          isRest: isRestMatch,
          restingTeamName: isRestMatch ? teamList[validTeamIdx]?.name : undefined,
          date: dateStr,
          time: timeStr,
          venueName: homeTeam?.venue || 'Pavelló Municipal',
          actaId: undefined
        });
      }
    }
  }

  // Deduplicate matches by actaId or round + normalized home/away team names
  const uniqueMatchesMap = new Map<string, NormalizedFcfMatch>();
  for (const m of matches) {
    const key = m.actaId
      ? `acta_${m.actaId}`
      : `j_${m.roundNumber}_${m.isRest ? 'rest' : 'match'}_${(m.homeTeamName || '').toLowerCase().trim()}___${(m.awayTeamName || '').toLowerCase().trim()}`;
    const existing = uniqueMatchesMap.get(key);
    if (!existing) {
      uniqueMatchesMap.set(key, m);
    } else {
      const existingHasScore = existing.scoreHome !== undefined && existing.scoreHome !== null;
      const newHasScore = m.scoreHome !== undefined && m.scoreHome !== null;
      if (newHasScore && !existingHasScore) {
        uniqueMatchesMap.set(key, m);
      } else if (!existingHasScore && !newHasScore) {
        if (m.date && !existing.date) {
          uniqueMatchesMap.set(key, m);
        }
      }
    }
  }
  const dedupedMatches = Array.from(uniqueMatchesMap.values());

  for (const m of dedupedMatches) {
    if (!m.isRest) {
      const hasScores = m.scoreHome !== undefined && m.scoreHome !== null && m.scoreAway !== undefined && m.scoreAway !== null;
      m.isPlayed = hasScores;
    }
  }

  return dedupedMatches;
}

/**
 * Normalizes raw FCF scorers/golejadors API data.
 */
export function normalizeFCFScorers(scorersData: any): NormalizedFcfScorer[] {
  if (!scorersData) return [];
  const list = Array.isArray(scorersData) ? scorersData : (scorersData.data || []);
  return list.map((item: any, idx: number) => {
    const playerName = item.jugador || item.nom_jugador || item.name || item.NOMBRE || 'Jugador';
    const teamName = item.equip || item.nom_equip || item.team || item.NOMBRE_EQUIPO || '';
    const goals = parseInt(item.gols || item.goles || item.goals || item.GOLS || 0) || 0;
    const penalties = item.penals !== undefined ? parseInt(item.penals) : undefined;
    const position = parseInt(item.posicio || item.posicion || (idx + 1)) || (idx + 1);

    return {
      position,
      playerName,
      teamName,
      goals,
      penalties
    };
  });
}


