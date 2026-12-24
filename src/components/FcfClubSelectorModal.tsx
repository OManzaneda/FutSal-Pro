import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Search,
  Building2,
  MapPin,
  Shield,
  ExternalLink,
  ChevronRight,
  Filter,
  Sparkles,
  Trophy,
  Check,
  Loader2,
  Phone,
  Mail,
  User,
  Navigation
} from 'lucide-react';
import { 
  FCF_CATALAN_CLUBS_DIRECTORY, 
  FCF_DELEGATIONS, 
  FCFTeamAddressInfo, 
  formatFcfShieldUrl, 
  searchLiveFCF, 
  fetchLiveFCFClub, 
  fetchLiveFCFCamp, 
  FCF_ALL_CATALAN_CLUBS
} from '../lib/fcfLookup';
import { cn } from '../lib/utils';
import { getCleanBaseName } from '../types';

export interface FcfClubCatalogItem {
  id: string;
  name: string;
  shortName?: string;
  fcfClubCode?: string;
  city: string;
  delegation?: string;
  venue: string;
  streetAddress?: string;
  postalCode?: string;
  logoUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  fcfUrl?: string;
}

// Comprehensive verified catalogue of Catalan clubs with official codes and metadata
const FALLBACK_CLUBS: FcfClubCatalogItem[] = [
  // --- GIRONA & RIPOLLÈS ---
  {
    id: '15788',
    fcfClubCode: '15788',
    name: 'Escola Futbol Sala Ripoll',
    shortName: 'EFS Ripoll',
    city: 'Ripoll',
    delegation: 'Girona',
    venue: 'Pavelló Municipal de l\'Avellaneda',
    streetAddress: 'Ronda Mas d\'en Bosch, s/n (Ctra. C-26, km 193,5)',
    postalCode: '17500',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png',
    primaryColor: '#ef4444',
    secondaryColor: '#1e293b',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/15788'
  },
  {
    id: '651471',
    fcfClubCode: '651471',
    name: 'Club Futbol Sala Porqueres',
    shortName: 'CFS Porqueres',
    city: 'Porqueres (Mata)',
    delegation: 'Girona',
    venue: 'Pavelló Municipal d\'Esports de Porqueres (Mata)',
    streetAddress: 'Carrer Montseny, s/n',
    postalCode: '17846',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000651471_cfsporqueres_200x200.png',
    primaryColor: '#3b82f6',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/651471'
  },
  {
    id: '1026404',
    fcfClubCode: '1026404',
    name: 'Girona Futsal CFS',
    shortName: 'Girona Futsal',
    city: 'Girona',
    delegation: 'Girona',
    venue: 'Pavelló Municipal de Girona-Fontajau / Santa Eugènia',
    streetAddress: 'Avinguda del Parc Esportiu, s/n',
    postalCode: '17007',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001026404_Escudo_Girona_Futsal__.png',
    primaryColor: '#ef4444',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/1026404'
  },
  {
    id: '967703',
    fcfClubCode: '967703',
    name: 'Sant Julià de Ramis CE',
    shortName: 'Sant Julià de Ramis',
    city: 'Sant Julià de Ramis',
    delegation: 'Girona',
    venue: 'Pavelló Municipal d\'Esports de Sant Julià de Ramis',
    streetAddress: 'Carrer de la Coma, s/n',
    postalCode: '17481',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png',
    primaryColor: '#10b981',
    secondaryColor: '#000000',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/967703'
  },
  {
    id: '656812',
    fcfClubCode: '656812',
    name: 'Vilafant FS',
    shortName: 'Vilafant',
    city: 'Vilafant',
    delegation: 'Girona',
    venue: 'Pavelló Municipal d\'Esports de Vilafant',
    streetAddress: 'Carrer Tramuntana, s/n',
    postalCode: '17740',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000656812_vilafantfs_200x200.png',
    primaryColor: '#eab308',
    secondaryColor: '#1e293b',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/656812'
  },
  {
    id: '1188091',
    fcfClubCode: '1188091',
    name: 'Atlètic Vidreres CFS',
    shortName: 'Atlètic Vidreres',
    city: 'Vidreres',
    delegation: 'Girona',
    venue: 'Pavelló Municipal de Vidreres',
    streetAddress: 'Carrer de Pau Casals, s/n',
    postalCode: '17411',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001188091_16450_VIDRERES_B.png',
    primaryColor: '#10b981',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/1188091'
  },
  {
    id: '1069481',
    fcfClubCode: '1069481',
    name: 'Blanesport 83 CFS',
    shortName: 'Blanesport 83',
    city: 'Blanes',
    delegation: 'Girona',
    venue: 'Ciutat Esportiva Blanes / Pavelló 4 Pistes',
    streetAddress: 'Carrer de Mas Enlaire, s/n',
    postalCode: '17300',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001069481_blaness.png',
    primaryColor: '#ef4444',
    secondaryColor: '#3b82f6',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/1069481'
  },
  {
    id: '756525',
    fcfClubCode: '756525',
    name: 'CFS Lloret',
    shortName: 'Lloret CFS',
    city: 'Lloret de Mar',
    delegation: 'Girona',
    venue: 'Pavelló Municipal d\'Esports de Lloret de Mar (El Molí)',
    streetAddress: 'Carrer del Rieral, 24',
    postalCode: '17310',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png',
    primaryColor: '#3b82f6',
    secondaryColor: '#f97316',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/756525'
  },
  {
    id: '833583',
    fcfClubCode: '833583',
    name: 'EFS Palafolls',
    shortName: 'Palafolls',
    city: 'Palafolls',
    delegation: 'Maresme',
    venue: 'Palauet Municipal de Palafolls',
    streetAddress: 'Carrer de la Costa Brava, s/n',
    postalCode: '08389',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000833583_sanluispalafolls_200.png',
    primaryColor: '#ef4444',
    secondaryColor: '#000000',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/833583'
  },
  {
    id: '1010371',
    fcfClubCode: '1010371',
    name: 'Inter Esportiu Malgrat CFS',
    shortName: 'Inter Malgrat',
    city: 'Malgrat de Mar',
    delegation: 'Maresme',
    venue: 'Pavelló Poliesportiu Municipal Germans Margall',
    streetAddress: 'Avinguda de Tarragona, s/n',
    postalCode: '08380',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001010371_Escut_Inter_Esportiu_Malgrat_Color.png',
    primaryColor: '#3b82f6',
    secondaryColor: '#eab308',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/1010371'
  },

  // --- BARCELONA & BARCELONÈS ---
  {
    id: '9801',
    fcfClubCode: '9801',
    name: 'Garcia FS (Industrias Santa Coloma)',
    shortName: 'Industrias',
    city: 'Santa Coloma de Gramenet',
    delegation: 'Barcelona',
    venue: 'Pavelló Nou de Santa Coloma',
    streetAddress: 'Carrer d\'Anna Frank, s/n',
    postalCode: '08923',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001107680_24.png',
    primaryColor: '#ffffff',
    secondaryColor: '#1e293b',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/9801'
  },
  {
    id: '1001',
    fcfClubCode: '1001',
    name: 'FC Barcelona Futsal',
    shortName: 'FC Barcelona',
    city: 'Barcelona',
    delegation: 'Barcelona',
    venue: 'Palau Blaugrana',
    streetAddress: 'Carrer d\'Aristides Maillol, s/n',
    postalCode: '08028',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000614269_FCB200.png',
    primaryColor: '#1d4ed8',
    secondaryColor: '#b91c1c',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/1001'
  },
  {
    id: '9812',
    fcfClubCode: '9812',
    name: 'FS L\'Hospitalet Bellsport (Bellsport A.E.)',
    shortName: 'Bellsport',
    city: 'L\'Hospitalet de Llobregat',
    delegation: 'Barcelona',
    venue: 'Pavelló Municipal Sergio Manzano',
    streetAddress: 'Carrer de la Feixa Llarga, s/n',
    postalCode: '08907',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001228086_bellesport.png',
    primaryColor: '#ef4444',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/9812'
  },
  {
    id: '7001539',
    fcfClubCode: '7001539',
    name: 'CFS Eixample (Eixample CF Sala)',
    shortName: 'Eixample',
    city: 'Barcelona',
    delegation: 'Barcelona',
    venue: 'Centre Esportiu Municipal Can Felipa',
    streetAddress: 'Carrer de Pallars, 277',
    postalCode: '08005',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000756515_cfseixample_200x200.png',
    primaryColor: '#eab308',
    secondaryColor: '#3b82f6',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/7001539'
  },

  // --- VALLÈS & OSONA ---
  {
    id: '9842',
    fcfClubCode: '9842',
    name: 'FS Ripollet (Ripollet F.S.)',
    shortName: 'FS Ripollet',
    city: 'Ripollet',
    delegation: 'Vallès Occidental',
    venue: 'Pavelló Municipal Joan Creus',
    streetAddress: 'Carrer de Padró, s/n',
    postalCode: '08291',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001188110_9842_RIPOLLET_C.png',
    primaryColor: '#3b82f6',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/9842'
  },
  {
    id: '15420',
    fcfClubCode: '15420',
    name: 'Inter Sabadell FS (FS Sabadell)',
    shortName: 'FS Sabadell',
    city: 'Sabadell',
    delegation: 'Vallès Occidental',
    venue: 'Pavelló Municipal Sol i Padris',
    streetAddress: 'Carrer de Sol i Padris, s/n',
    postalCode: '08203',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000015420_escudo.jpg',
    primaryColor: '#3b82f6',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/15420'
  },
  {
    id: '1118',
    fcfClubCode: '1118',
    name: 'FS Terrassa (Can Colapi)',
    shortName: 'FS Terrassa',
    city: 'Terrassa',
    delegation: 'Vallès Occidental',
    venue: 'Pavelló Municipal de Can Jofresa',
    streetAddress: 'Carrer de Colom, 455',
    postalCode: '08223',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000001118_escudo.jpg',
    primaryColor: '#ef4444',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/1118'
  },
  {
    id: '9835',
    fcfClubCode: '9835',
    name: 'FS Rubí (Rubí C.E.F.S.)',
    shortName: 'FS Rubí',
    city: 'Rubí',
    delegation: 'Vallès Occidental',
    venue: 'Pavelló Municipal de la Llana',
    streetAddress: 'Carrer de la Llana, s/n',
    postalCode: '08191',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000065941_escudo_para_federacion.png',
    primaryColor: '#ef4444',
    secondaryColor: '#1e293b',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/9835'
  },
  {
    id: '9804',
    fcfClubCode: '9804',
    name: 'FS Sant Cugat (Sant Cugat F.S.)',
    shortName: 'Sant Cugat',
    city: 'Sant Cugat del Vallès',
    delegation: 'Vallès Occidental',
    venue: 'Pavelló Municipal ZEM Rambla del Celler',
    streetAddress: 'Rambla del Celler, s/n',
    postalCode: '08172',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000977127_Escut_Sant_cugat_45_anys_2023_Negre.png',
    primaryColor: '#ef4444',
    secondaryColor: '#000000',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/9804'
  },
  {
    id: '15514',
    fcfClubCode: '15514',
    name: 'Escola FS Ciutat Granollers',
    shortName: 'Granollers',
    city: 'Granollers',
    delegation: 'Vallès Oriental',
    venue: 'Pavelló Municipal El Tub',
    streetAddress: 'Carrer de Girona, s/n',
    postalCode: '08402',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001188150_15514_FS_CIUTAT_GRANOLLERS_C.png',
    primaryColor: '#3b82f6',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/15514'
  },
  {
    id: '15227',
    fcfClubCode: '15227',
    name: 'FS Mollet (Pemar Mollet FS)',
    shortName: 'Mollet',
    city: 'Mollet del Vallès',
    delegation: 'Vallès Oriental',
    venue: 'Pavelló Municipal Plana Lledó',
    streetAddress: 'Carrer de Can Fàbregas, s/n',
    postalCode: '08100',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000015227_escudo.jpg',
    primaryColor: '#ef4444',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/15227'
  },
  {
    id: '15523',
    fcfClubCode: '15523',
    name: 'FS Vic (Sant Vicenç Castellet AsocFS)',
    shortName: 'FS Vic',
    city: 'Vic',
    delegation: 'Catalunya Central',
    venue: 'Pavelló Municipal Castell d\'en Mader',
    streetAddress: 'Carrer de Castell d\'en Mader, s/n',
    postalCode: '08500',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000007813_LogoAFS_ok.jpg',
    primaryColor: '#ef4444',
    secondaryColor: '#000000',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/15523'
  },
  {
    id: '9819',
    fcfClubCode: '9819',
    name: 'Futbol Manresa Club FS (Covisa Manresa)',
    shortName: 'Covisa Manresa',
    city: 'Manresa',
    delegation: 'Catalunya Central',
    venue: 'Pavelló Nou Congost',
    streetAddress: 'Avinguda Universitària, 8',
    postalCode: '08242',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000009819_escudo.jpg',
    primaryColor: '#ef4444',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/9819'
  },
  {
    id: '15353',
    fcfClubCode: '15353',
    name: 'Maristes Igualada CEFS',
    shortName: 'FS Igualada',
    city: 'Igualada',
    delegation: 'Catalunya Central',
    venue: 'Pavelló Municipal Les Comes',
    streetAddress: 'Avinguda de Països Catalans, s/n',
    postalCode: '08700',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000015353_escudo.jpg',
    primaryColor: '#3b82f6',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/15353'
  },

  // --- MARESME ---
  {
    id: '15496',
    fcfClubCode: '15496',
    name: 'Futsal Mataró Club Esp.',
    shortName: 'Futsal Mataró',
    city: 'Mataró',
    delegation: 'Maresme',
    venue: 'Pavelló Municipal Teresa Maria Roca',
    streetAddress: 'Carrer de Galicia, 56',
    postalCode: '08304',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000653378_mataro_200x200.png',
    primaryColor: '#ef4444',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/15496'
  },
  {
    id: '1045',
    fcfClubCode: '1045',
    name: 'Premià Club Esp.',
    shortName: 'Premià de Mar',
    city: 'Premià de Mar',
    delegation: 'Maresme',
    venue: 'Pavelló Municipal d\'Esports de Premià de Mar',
    streetAddress: 'Camí del Mig, s/n',
    postalCode: '08330',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000664680_cepremia_200x200.png',
    primaryColor: '#3b82f6',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/1045'
  },
  {
    id: '15404',
    fcfClubCode: '15404',
    name: 'Masnou Inter Dinamic FS',
    shortName: 'El Masnou',
    city: 'El Masnou',
    delegation: 'Maresme',
    venue: 'Complex Esportiu Municipal del Masnou',
    streetAddress: 'Carrer d\'Itàlia, s/n',
    postalCode: '08320',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000263274_ESCUDO_BUENO_IMPRESIONES_.png',
    primaryColor: '#3b82f6',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/15404'
  },
  {
    id: '15502',
    fcfClubCode: '15502',
    name: 'Pineda de Mar F Sala',
    shortName: 'Pineda',
    city: 'Pineda de Mar',
    delegation: 'Maresme',
    venue: 'Pavelló Municipal Nino Buscató',
    streetAddress: 'Carrer de Sant Joan, s/n',
    postalCode: '08397',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000015502_escudo.jpg',
    primaryColor: '#3b82f6',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/15502'
  },
  {
    id: '1072',
    fcfClubCode: '1072',
    name: 'Calella C.F.',
    shortName: 'Calella',
    city: 'Calella',
    delegation: 'Maresme',
    venue: 'Pavelló Municipal d\'Esports de Calella',
    streetAddress: 'Carrer de Sant Jaume, s/n',
    postalCode: '08370',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000001072_escudo.jpg',
    primaryColor: '#10b981',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/1072'
  },

  // --- BAIX LLOBREGAT ---
  {
    id: '9805',
    fcfClubCode: '9805',
    name: 'Martorell FS (FS Garcia)',
    shortName: 'Martorell',
    city: 'Martorell',
    delegation: 'Baix Llobregat',
    venue: 'Pavelló Municipal de Can Cases',
    streetAddress: 'Avinguda de Can Cases, s/n',
    postalCode: '08760',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000009805_escudo.jpg',
    primaryColor: '#ef4444',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/9805'
  },
  {
    id: '28476142',
    fcfClubCode: '28476142',
    name: 'Penya Esplugues A.E.',
    shortName: 'Esplugues',
    city: 'Esplugues de Llobregat',
    delegation: 'Baix Llobregat',
    venue: 'Complex Esportiu Municipal Les Moreres',
    streetAddress: 'Carrer de Sant Mateu, s/n',
    postalCode: '08950',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000662690_penyaesplugues_200x200.png',
    primaryColor: '#ef4444',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/28476142'
  },
  {
    id: '15165',
    fcfClubCode: '15165',
    name: 'Pallejà F.S.',
    shortName: 'Pallejà',
    city: 'Pallejà',
    delegation: 'Baix Llobregat',
    venue: 'Pavelló Municipal de Pallejà',
    streetAddress: 'Avinguda de Barcelona, s/n',
    postalCode: '08780',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000572488_pallejacfs_200x200.png',
    primaryColor: '#3b82f6',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/15165'
  },
  {
    id: '7810',
    fcfClubCode: '7810',
    name: 'Castelldefels F.S.',
    shortName: 'Castelldefels',
    city: 'Castelldefels',
    delegation: 'Baix Llobregat',
    venue: 'Complex Esportiu Municipal Can Roca',
    streetAddress: 'Carrer de Primer de Maig, s/n',
    postalCode: '08860',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000695434_fscastelldefels_200x200.png',
    primaryColor: '#eab308',
    secondaryColor: '#3b82f6',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/7810'
  },
  {
    id: '15176',
    fcfClubCode: '15176',
    name: 'Cornellà C.F.S.',
    shortName: 'Cornellà',
    city: 'Cornellà de Llobregat',
    delegation: 'Baix Llobregat',
    venue: 'Pavelló Municipal Parc Esportiu Llobregat',
    streetAddress: 'Carrer del Fòrum, s/n',
    postalCode: '08940',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000936799_15176_cornellacfs_200x200.png',
    primaryColor: '#10b981',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/15176'
  },
  {
    id: '9803',
    fcfClubCode: '9803',
    name: 'Gavà FS',
    shortName: 'Gavà',
    city: 'Gavà',
    delegation: 'Baix Llobregat',
    venue: 'Pavelló Municipal Can Tintorer',
    streetAddress: 'Carrer de Salvador Lluch, s/n',
    postalCode: '08850',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001270581_gavafs.png',
    primaryColor: '#3b82f6',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/9803'
  },

  // --- TARRAGONA & TERRES DE L'EBRE ---
  {
    id: '16001',
    fcfClubCode: '16001',
    name: 'Amics de Reus AFS (FS Reus)',
    shortName: 'Reus Futsal',
    city: 'Reus',
    delegation: 'Tarragona',
    venue: 'Pavelló Olímpic Municipal de Reus',
    streetAddress: 'Carrer de Marià Fortuny, s/n',
    postalCode: '43204',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000016001_escudo.jpg',
    primaryColor: '#ef4444',
    secondaryColor: '#000000',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/16001'
  },
  {
    id: '3001',
    fcfClubCode: '3001',
    name: 'Gimnàstic de Tarragona (Nàstic FS)',
    shortName: 'Nàstic FS',
    city: 'Tarragona',
    delegation: 'Tarragona',
    venue: 'Pavelló Municipal del Serrallo',
    streetAddress: 'Moll de Costa, s/n',
    postalCode: '43004',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000760745_nastic_200.png',
    primaryColor: '#dc2626',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/3001'
  },
  {
    id: '16061',
    fcfClubCode: '16061',
    name: 'Salou F.S. (CFS Salou)',
    shortName: 'Salou',
    city: 'Salou',
    delegation: 'Tarragona',
    venue: 'Pavelló Municipal de Salou',
    streetAddress: 'Carrer de Terres de Ponent, s/n',
    postalCode: '43840',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000044798_ESCUDO_CSFS_trazado.png',
    primaryColor: '#3b82f6',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/16061'
  },
  {
    id: '16065',
    fcfClubCode: '16065',
    name: 'Valls Club Futsal',
    shortName: 'Valls',
    city: 'Valls',
    delegation: 'Tarragona',
    venue: 'Pavelló Municipal Joana Ballart',
    streetAddress: 'Carrer d\'en Bosc, s/n',
    postalCode: '43800',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000665031_futsalvalls_200x200.png',
    primaryColor: '#ef4444',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/16065'
  },
  {
    id: '47011302',
    fcfClubCode: '47011302',
    name: 'Tortosa Ebre C.F.',
    shortName: 'Tortosa',
    city: 'Tortosa',
    delegation: 'Tarragona',
    venue: 'Pavelló Poliesportiu Municipal Ferreries',
    streetAddress: 'Carrer de Tarragona, s/n',
    postalCode: '43500',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000003025_escudo.jpg',
    primaryColor: '#ef4444',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/47011302'
  },

  // --- LLEIDA & PONENT ---
  {
    id: '16876',
    fcfClubCode: '16876',
    name: 'Lleida MRW CFS',
    shortName: 'FS Lleida',
    city: 'Lleida',
    delegation: 'Lleida',
    venue: 'Pavelló Barris Nord',
    streetAddress: 'Passeig de Ronda, s/n',
    postalCode: '25005',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000016876_escudo.jpg',
    primaryColor: '#3b82f6',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/16876'
  },
  {
    id: '16872',
    fcfClubCode: '16872',
    name: 'Balaguer CFS',
    shortName: 'Balaguer',
    city: 'Balaguer',
    delegation: 'Lleida',
    venue: 'Pavelló Municipal Inpacsa',
    streetAddress: 'Carrer de Barcelona, s/n',
    postalCode: '25600',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000002565_escut.jpg',
    primaryColor: '#ef4444',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/16872'
  },
  {
    id: '16925',
    fcfClubCode: '16925',
    name: 'La Seu d\'Urgell CF Sala',
    shortName: 'La Seu',
    city: 'La Seu d\'Urgell',
    delegation: 'Lleida',
    venue: 'Palau d\'Esports de La Seu d\'Urgell',
    streetAddress: 'Camí Ral de Cerdanya, s/n',
    postalCode: '25700',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000041912_logo_club_futbol.jpg',
    primaryColor: '#3b82f6',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/16925'
  },
  {
    id: '15247',
    fcfClubCode: '15247',
    name: 'Vilafranca AJ 77 CFS',
    shortName: 'FS Vilafranca',
    city: 'Vilafranca del Penedès',
    delegation: 'Barcelona',
    venue: 'Pavelló Municipal d\'Esports de Vilafranca',
    streetAddress: 'Carrer de Barcelona, s/n',
    postalCode: '08720',
    logoUrl: 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000015247_escudo.jpg',
    primaryColor: '#3b82f6',
    secondaryColor: '#ffffff',
    fcfUrl: 'https://www.fcf.cat/ca/clubs/15247'
  }
];

export const FCF_DISCIPLINE_CATEGORIES = [
  'Tota Catalunya',
  'Girona',
  'Barcelona',
  'Maresme',
  'Vallès Occidental',
  'Vallès Oriental',
  'Catalunya Central',
  'Tarragona',
  'Lleida'
];

// Global memory cache for resolved club shields to prevent duplicate fetches across modal sessions
const resolvedShieldsCache = new Map<string, string>();

const ClubShield: React.FC<{ clubId: string; clubName: string; initialLogoUrl?: string }> = ({ clubId, clubName, initialLogoUrl }) => {
  const [logo, setLogo] = useState<string>(() => {
    if (resolvedShieldsCache.has(clubId)) return resolvedShieldsCache.get(clubId)!;
    if (initialLogoUrl && !initialLogoUrl.includes('default.png')) return initialLogoUrl;
    return '';
  });
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (logo || failed) return;
    
    setLoading(true);
    let active = true;

    const fetchRealLogo = async () => {
      try {
        // Step 1: Try direct official club endpoint first (most accurate, fast, and reliable!)
        try {
          const clubRes = await fetch(`/api/fcf/club/${clubId}`);
          if (clubRes.ok) {
            const clubJson = await clubRes.json();
            const info = clubJson.data?.info || {};
            let fichero = info.FICHERO || '';
            if (fichero) {
              const clean = fichero.replace(/^\/+/, '');
              const finalLogo = clean.startsWith('http') ? clean : `https://files.fcf.cat/escudos/clubes/escudos/${clean}`;
              if (active) {
                resolvedShieldsCache.set(clubId, finalLogo);
                setLogo(finalLogo);
                return;
              }
            }
          }
        } catch (err) {
          console.warn(`Direct club fetch failed for logo recovery (${clubId}):`, err);
        }

        // Step 2: Fallback to fuzzy search API by name
        try {
          const res = await fetch(`/api/fcf/search?q=${encodeURIComponent(clubName)}`);
          if (res.ok) {
            const data = await res.json();
            const list = data.clubs || [];
            // Looser match by cleaning common prefixes and comparing ID
            const found = list.find((c: any) => 
              String(c.id) === clubId || 
              String(c.codclub) === clubId || 
              c.name.toLowerCase().includes(clubName.toLowerCase()) ||
              clubName.toLowerCase().includes(c.name.toLowerCase())
            );
            if (found && found.logo && active) {
              resolvedShieldsCache.set(clubId, found.logo);
              setLogo(found.logo);
              return;
            }
          }
        } catch (err) {
          console.warn(`Fuzzy search fallback failed for logo recovery (${clubName}):`, err);
        }
        
        if (active) setFailed(true);
      } catch (e) {
        if (active) setFailed(true);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchRealLogo();

    return () => {
      active = false;
    };
  }, [clubId, clubName, logo, failed]);

  if (logo && !failed) {
    return (
      <img 
        src={logo} 
        alt="" 
        className="w-full h-full object-contain" 
        referrerPolicy="no-referrer"
        onError={() => {
          setFailed(true);
          resolvedShieldsCache.delete(clubId);
        }}
      />
    );
  }

  if (loading) {
    return (
      <div className="w-4 h-4 border-2 border-amber-500/20 border-t-amber-500 rounded-full animate-spin shrink-0" />
    );
  }

  return <Shield className="w-5 h-5 text-amber-500/40" />;
};

interface FcfClubSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectClub: (club: FcfClubCatalogItem) => void;
  selectedClubId?: string;
  title?: string;
  teamName: string;
  onApplyFcfData: (data: {
    logoUrl?: string;
    venue?: string;
    streetAddress?: string;
    city?: string;
    postalCode?: string;
    province?: string;
    latitude?: number;
    longitude?: number;
    coordinates?: string;
    googleMapsUrl?: string;
    fcfClubId?: string;
    technicalMember?: { name: string; role: string };
  }) => void;
}

export const FcfClubSelectorModal: React.FC<FcfClubSelectorModalProps> = ({
  isOpen,
  onClose,
  onSelectClub,
  selectedClubId,
  title = "Directorio de Clubes FCF",
  teamName = '',
  onApplyFcfData
}) => {
  const [activeTab, setActiveTab] = useState<'catalog' | 'liveSearch'>('catalog');
  
  // Local Catalog State
  const [selectedDelegation, setSelectedDelegation] = useState<string>('Tota Catalunya');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Live FCF Search States (from FcfTeamInfoLookup)
  const [liveQuery, setLiveQuery] = useState('');
  const [isLiveLoading, setIsLiveLoading] = useState(false);
  const [liveClubs, setLiveClubs] = useState<any[]>([]);
  const [liveCamps, setLiveCamps] = useState<any[]>([]);
  const [selectedLiveClub, setSelectedLiveClub] = useState<any>(null);
  const [selectedLiveCamp, setSelectedLiveCamp] = useState<any>(null);
  const [clubTeams, setClubTeams] = useState<any[]>([]);
  const [liveFeedbackMsg, setLiveFeedbackMsg] = useState<string | null>(null);

  // Pre-fill live query with clean team name when live tab opens
  useEffect(() => {
    if (isOpen && activeTab === 'liveSearch' && !liveQuery) {
      const initialQ = getCleanBaseName(teamName) || teamName || '';
      setLiveQuery(initialQ);
      if (initialQ) {
        performLiveSearch(initialQ);
      }
    }
  }, [isOpen, activeTab, teamName]);

  const performLiveSearch = async (text: string) => {
    if (!text.trim()) return;
    setIsLiveLoading(true);
    setSelectedLiveClub(null);
    setSelectedLiveCamp(null);
    setLiveFeedbackMsg(null);
    try {
      const cleanTarget = getCleanBaseName(text);
      const lowerClean = cleanTarget.toLowerCase();

      // Primary check directory
      const catalogMatch = FCF_CATALAN_CLUBS_DIRECTORY.find(item => {
        const itemLower = item.name.toLowerCase();
        return itemLower.includes(lowerClean) || lowerClean.includes(itemLower) || 
               itemLower.replace(/[^a-z0-9]/g, '').includes(lowerClean.replace(/[^a-z0-9]/g, ''));
      });

      if (catalogMatch) {
        setSelectedLiveCamp({
          nombre: catalogMatch.venue,
          direccion: catalogMatch.streetAddress,
          localidad: catalogMatch.city,
          codigo_postal: catalogMatch.postalCode || '',
          provincia: catalogMatch.delegation || 'Catalunya',
          latitud: String(catalogMatch.latitude),
          longitud: String(catalogMatch.longitude)
        });
      }

      let foundClubs: any[] = [];

      // Check numeric
      if (/^\d{3,7}$/.test(text.trim())) {
        const directClubId = text.trim();
        try {
          const directRes = await fetchLiveFCFClub(directClubId);
          if (directRes?.info) {
            setSelectedLiveClub(directRes.info);
            foundClubs = [{
              id: directClubId,
              name: directRes.info.NOMBRE || `Club FCF #${directClubId}`,
              location: directRes.info.LOCALIDAD || '',
              codclub: directClubId
            }, ...foundClubs];
          }
        } catch (e) {}
      }

      let results = await searchLiveFCF(text.trim());
      foundClubs = [...foundClubs, ...(results.clubs || [])];
      let foundCamps = results.camps || [];

      if (foundClubs.length === 0 && foundCamps.length === 0 && cleanTarget && cleanTarget !== text) {
        results = await searchLiveFCF(cleanTarget);
        foundClubs = results.clubs || [];
        foundCamps = results.camps || [];
      }

      if (foundCamps.length === 0 && cleanTarget) {
        const pavResults = await searchLiveFCF(`${cleanTarget} Pavelló`);
        if (pavResults.camps && pavResults.camps.length > 0) {
          foundCamps = pavResults.camps;
        }
      }

      setLiveClubs(foundClubs);
      setLiveCamps(foundCamps);

      // Auto-load match club
      if (foundClubs.length > 0) {
        let bestClub = foundClubs[0];
        const matched = foundClubs.find((c: any) => 
          c.name?.toLowerCase().includes(lowerClean) || lowerClean.includes(c.name?.toLowerCase())
        );
        if (matched) bestClub = matched;

        try {
          const clubRes = await fetchLiveFCFClub(bestClub.id);
          if (clubRes?.info && (clubRes.info.NOMBRE || clubRes.info.DOMICILIO)) {
            setSelectedLiveClub(clubRes.info);
            setClubTeams(clubRes.equips || clubRes.teams || []);
          } else {
            setSelectedLiveClub({
              NOMBRE: bestClub.name,
              LOCALIDAD: bestClub.location || ''
            });
            setClubTeams([]);
          }
        } catch (err) {
          setSelectedLiveClub({
            NOMBRE: bestClub.name,
            LOCALIDAD: bestClub.location || ''
          });
          setClubTeams([]);
        }
      } else {
        setSelectedLiveClub({
          NOMBRE: text,
          LOCALIDAD: ''
        });
        setClubTeams([]);
      }

      // Auto-load camp
      if (!catalogMatch && foundCamps.length > 0) {
        let bestCamp = foundCamps[0];
        const pav = foundCamps.find((c: any) => {
          const n = (c.name || '').toLowerCase();
          return n.includes('pavell') || n.includes('pabell') || n.includes('poliesportiu') || n.includes('sports');
        });
        if (pav) bestCamp = pav;

        try {
          const campRes = await fetchLiveFCFCamp(bestCamp.id);
          if (campRes && campRes.nombre) {
            setSelectedLiveCamp(campRes);
          } else {
            setSelectedLiveCamp({
              nombre: bestCamp.name,
              direccion: bestCamp.address || '',
              localidad: ''
            });
          }
        } catch (err) {
          setSelectedLiveCamp({
            nombre: bestCamp.name,
            direccion: bestCamp.address || '',
            localidad: ''
          });
        }
      }
    } catch (e) {
      console.warn('Error in live search:', e);
    } finally {
      setIsLiveLoading(false);
    }
  };

  const handleSelectLiveClub = async (clubItem: any) => {
    setIsLiveLoading(true);
    setClubTeams([]);
    try {
      const clubRes = await fetchLiveFCFClub(clubItem.id);
      if (clubRes?.info) {
        setSelectedLiveClub(clubRes.info);
        setClubTeams(clubRes.equips || clubRes.teams || []);
      }
      if (clubItem.location) {
        const campSearch = await searchLiveFCF(clubItem.location);
        if (campSearch.camps && campSearch.camps.length > 0) {
          const cRes = await fetchLiveFCFCamp(campSearch.camps[0].id);
          if (cRes) setSelectedLiveCamp(cRes);
        }
      }
    } catch (e) {
      console.warn('Error selecting live club:', e);
    } finally {
      setIsLiveLoading(false);
    }
  };

  const handleImportTeam = (teamItem: any) => {
    const dataToApply: any = {};

    if (selectedLiveClub?.FICHERO) {
      const logoClean = selectedLiveClub.FICHERO.replace(/^\/+/, '');
      dataToApply.logoUrl = logoClean.startsWith('http')
        ? logoClean
        : `https://files.fcf.cat/escudos/clubes/escudos/${logoClean}`;
    }

    if (selectedLiveCamp) {
      dataToApply.venue = selectedLiveCamp.nombre;
      dataToApply.streetAddress = selectedLiveCamp.direccion;
      dataToApply.city = selectedLiveCamp.localidad;
      dataToApply.postalCode = selectedLiveCamp.codigo_postal;
      dataToApply.province = selectedLiveCamp.provincia;

      if (selectedLiveCamp.latitud && selectedLiveCamp.longitud) {
        const lat = parseFloat(selectedLiveCamp.latitud);
        const lng = parseFloat(selectedLiveCamp.longitud);
        dataToApply.latitude = lat;
        dataToApply.longitude = lng;
        dataToApply.coordinates = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        dataToApply.googleMapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;
      }
    } else if (selectedLiveClub) {
      dataToApply.streetAddress = selectedLiveClub.DOMICILIO;
      dataToApply.city = selectedLiveClub.LOCALIDAD;
      dataToApply.postalCode = selectedLiveClub.CODIGO_POSTAL;
      dataToApply.province = selectedLiveClub.PROVINCIA;
    }

    const detectedClubId = selectedLiveClub?.CODIGO || selectedLiveClub?.ID_CLUB || selectedLiveClub?.id || (liveClubs.length > 0 ? liveClubs[0].id : undefined);
    if (detectedClubId) {
      dataToApply.fcfClubId = String(detectedClubId);
    }

    const tName = teamItem.NOMBRE || teamItem.name || teamItem.equip || '';
    if (tName) dataToApply.teamName = tName;
    const tCat = teamItem.CATEGORIA || teamItem.categoria || teamItem.category || '';
    if (tCat) dataToApply.category = tCat;
    const tLetter = teamItem.LETRA || teamItem.letra || teamItem.letter || '';
    if (tLetter) dataToApply.letter = tLetter;

    onApplyFcfData(dataToApply);
    setLiveFeedbackMsg(`⚡ ¡Equipo "${tName}" importado con éxito!`);
    setTimeout(() => {
      onClose();
    }, 850);
  };

  const handleSelectLiveCamp = async (campItem: any) => {
    setIsLiveLoading(true);
    try {
      const cRes = await fetchLiveFCFCamp(campItem.id);
      if (cRes) setSelectedLiveCamp(cRes);
    } catch (e) {
      console.warn('Error selecting live camp:', e);
    } finally {
      setIsLiveLoading(false);
    }
  };

  const handleLiveImportAll = () => {
    const dataToApply: any = {};

    if (selectedLiveClub?.FICHERO) {
      const logoClean = selectedLiveClub.FICHERO.replace(/^\/+/, '');
      dataToApply.logoUrl = logoClean.startsWith('http')
        ? logoClean
        : `https://files.fcf.cat/escudos/clubes/escudos/${logoClean}`;
    }

    if (selectedLiveCamp) {
      dataToApply.venue = selectedLiveCamp.nombre;
      dataToApply.streetAddress = selectedLiveCamp.direccion;
      dataToApply.city = selectedLiveCamp.localidad;
      dataToApply.postalCode = selectedLiveCamp.codigo_postal;
      dataToApply.province = selectedLiveCamp.provincia;

      if (selectedLiveCamp.latitud && selectedLiveCamp.longitud) {
        const lat = parseFloat(selectedLiveCamp.latitud);
        const lng = parseFloat(selectedLiveCamp.longitud);
        dataToApply.latitude = lat;
        dataToApply.longitude = lng;
        dataToApply.coordinates = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        dataToApply.googleMapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;
      }
    } else if (selectedLiveClub) {
      dataToApply.streetAddress = selectedLiveClub.DOMICILIO;
      dataToApply.city = selectedLiveClub.LOCALIDAD;
      dataToApply.postalCode = selectedLiveClub.CODIGO_POSTAL;
      dataToApply.province = selectedLiveClub.PROVINCIA;
    }

    const detectedClubId = selectedLiveClub?.CODIGO || selectedLiveClub?.ID_CLUB || selectedLiveClub?.id || (liveClubs.length > 0 ? liveClubs[0].id : undefined);
    if (detectedClubId) {
      dataToApply.fcfClubId = String(detectedClubId);
    }

    if (selectedLiveClub?.NOMBRE_RESP) {
      dataToApply.technicalMember = {
        name: selectedLiveClub.NOMBRE_RESP,
        role: 'Responsable Club FCF'
      };
    }

    onApplyFcfData(dataToApply);
    setLiveFeedbackMsg('⚡ ¡Datos de la FCF e información de pista importados!');
    setTimeout(() => {
      onClose();
    }, 850);
  };

  const handleLiveImportLogoOnly = () => {
    if (!selectedLiveClub?.FICHERO) return;
    const logoClean = selectedLiveClub.FICHERO.replace(/^\/+/, '');
    const fullLogo = logoClean.startsWith('http')
      ? logoClean
      : `https://files.fcf.cat/escudos/clubes/escudos/${logoClean}`;
    onApplyFcfData({ logoUrl: fullLogo });
    setLiveFeedbackMsg('🛡️ ¡Escudo FCF aplicado!');
  };

  const handleLiveImportVenueOnly = () => {
    if (!selectedLiveCamp) return;
    const lat = selectedLiveCamp.latitud ? parseFloat(selectedLiveCamp.latitud) : undefined;
    const lng = selectedLiveCamp.longitud ? parseFloat(selectedLiveCamp.longitud) : undefined;

    onApplyFcfData({
      venue: selectedLiveCamp.nombre,
      streetAddress: selectedLiveCamp.direccion,
      city: selectedLiveCamp.localidad,
      postalCode: selectedLiveCamp.codigo_postal,
      province: selectedLiveCamp.provincia,
      latitude: lat,
      longitude: lng,
      coordinates: lat && lng ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : undefined,
      googleMapsUrl: lat && lng ? `https://www.google.com/maps?q=${lat},${lng}` : undefined
    });
    setLiveFeedbackMsg('🏟️ ¡Pista oficial y coordenadas GPS aplicadas!');
  };

  const filteredClubs = useMemo(() => {
    let list = FCF_ALL_CATALAN_CLUBS;

    if (selectedDelegation !== 'Tota Catalunya') {
      list = list.filter(c => 
        c.delegation.toLowerCase().includes(selectedDelegation.toLowerCase()) ||
        selectedDelegation.toLowerCase().includes(c.delegation.toLowerCase())
      );
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(c => 
        c.name.toLowerCase().includes(q) ||
        (c.shortName && c.shortName.toLowerCase().includes(q)) ||
        c.city.toLowerCase().includes(q) ||
        c.venue.toLowerCase().includes(q) ||
        (c.fcfClubCode && c.fcfClubCode.includes(q)) ||
        c.id.includes(q)
      );
    }

    return list;
  }, [selectedDelegation, searchQuery]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[890] bg-zinc-950 flex flex-col w-full h-full min-h-screen max-h-screen overflow-hidden animate-fadeIn">
      <div className="w-full h-full flex flex-col overflow-hidden text-white flex-1">
        
        {/* HEADER */}
        <div className="p-4 sm:px-8 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-700 border border-amber-400/30 flex items-center justify-center shrink-0 shadow-lg shadow-amber-500/20">
              <Building2 className="w-5 h-5 text-black" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-white truncate flex items-center gap-2">
                <span>{title}</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0">
                  {activeTab === 'catalog' ? `${filteredClubs.length} Clubs` : 'Soporte FCF Live'}
                </span>
              </h2>
              <p className="text-xs text-zinc-400 truncate">
                {activeTab === 'catalog' 
                  ? 'Explora el catálogo offline de clubes federados de Cataluña.'
                  : 'Consulta en tiempo real la base de datos oficial de la Federació Catalana de Futbol.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onClose}
              className="p-2.5 text-zinc-400 hover:text-white rounded-xl bg-zinc-800 hover:bg-zinc-700 transition-colors cursor-pointer flex items-center justify-center"
              title="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* TAB SELECTOR */}
        <div className="px-4 sm:px-8 py-2 border-b border-zinc-800 bg-zinc-900/60 flex items-center gap-2 shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 shrink-0",
              activeTab === 'catalog'
                ? "bg-amber-500 text-black shadow-lg shadow-amber-500/20"
                : "text-zinc-400 hover:text-white hover:bg-white/5"
            )}
          >
            <Building2 className="w-4 h-4" />
            <span>Catálogo Local ({FCF_ALL_CATALAN_CLUBS.length} Clubs)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('liveSearch')}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 shrink-0",
              activeTab === 'liveSearch'
                ? "bg-emerald-500 text-black shadow-lg shadow-emerald-500/20"
                : "text-zinc-400 hover:text-white hover:bg-white/5"
            )}
          >
            <Sparkles className="w-4 h-4" />
            <span>Buscador Inteligente FCF (En Vivo)</span>
          </button>
        </div>

        {/* TAB CONTENTS */}
        <div className="flex-1 flex flex-col overflow-hidden w-full">
          
          {/* TAB 1: LOCAL CATALOG VIEW */}
          {activeTab === 'catalog' && (
            <div className="flex-1 flex flex-col overflow-hidden w-full">
              {/* SEARCH BAR & DELEGATION TABS */}
              <div className="p-4 sm:px-8 bg-zinc-900/20 border-b border-zinc-800/50 space-y-3 shrink-0">
                <div className="relative">
                  <Search className="w-4 h-4 text-amber-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar por nombre de club, municipio o código FCF (ej: Ripoll, Porqueres, 15788, 1104)..."
                    className="w-full pl-10 pr-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400 font-bold shadow-inner"
                    autoFocus
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-400 hover:text-white"
                    >
                      Limpiar
                    </button>
                  )}
                </div>

                {/* Delegation Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                  {FCF_DISCIPLINE_CATEGORIES.map((del) => (
                    <button
                      key={del}
                      onClick={() => setSelectedDelegation(del)}
                      className={cn(
                        "px-3 py-1.5 rounded-xl text-[11px] font-black whitespace-nowrap transition-all cursor-pointer border shrink-0",
                        selectedDelegation === del
                          ? "bg-amber-500 text-black border-amber-400 shadow-md shadow-amber-500/20"
                          : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white hover:border-zinc-700"
                      )}
                    >
                      {del}
                    </button>
                  ))}
                </div>
              </div>

              {/* CLUB LIST GRID */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-4 scrollbar-thin scrollbar-thumb-zinc-800">
                <div className="flex items-center justify-between text-xs text-zinc-400 font-black uppercase tracking-wider">
                  <span>Clubs en Catálogo ({filteredClubs.length})</span>
                  <span>Haz clic en un club para cargar sus datos</span>
                </div>

                {filteredClubs.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredClubs.map((club) => {
                      const isSelected = selectedClubId === club.id || selectedClubId === club.fcfClubCode;

                      return (
                        <div
                          key={`fcf_club_card_${club.id}`}
                          onClick={() => {
                            onSelectClub(club);
                            onClose();
                          }}
                          className={cn(
                            "p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-3 group relative text-left",
                            isSelected
                              ? "bg-amber-500/10 border-amber-500/80 shadow-lg shadow-amber-500/10 ring-1 ring-amber-500/40"
                              : "bg-zinc-900/70 hover:bg-zinc-900 border-zinc-800 hover:border-amber-500/40"
                          )}
                        >
                          {/* Club Top Row */}
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-12 h-12 rounded-xl bg-zinc-950 border border-zinc-800 p-1 flex items-center justify-center shrink-0 shadow-inner group-hover:border-amber-500/30 transition-colors">
                              <ClubShield 
                                clubId={club.id} 
                                clubName={club.shortName || club.name} 
                                initialLogoUrl={club.logoUrl} 
                              />
                            </div>

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-zinc-800 text-zinc-300 border border-white/5">
                                  {club.delegation}
                                </span>
                                {club.fcfClubCode && (
                                  <span className="px-2 py-0.5 rounded text-[9px] font-mono font-black bg-amber-500/20 text-amber-300 border border-amber-500/30" title="ID Club">
                                    ID Club: {club.id}
                                  </span>
                                )}
                              </div>

                              <h3 className="text-xs sm:text-sm font-black text-white group-hover:text-amber-300 transition-colors truncate">
                                {club.name}
                              </h3>
                              <p className="text-[11px] text-zinc-400 flex items-center gap-1 truncate font-medium">
                                <MapPin className="w-3 h-3 text-zinc-500 shrink-0" />
                                <span>{club.city}</span>
                              </p>
                            </div>
                          </div>

                          {/* Venue & Action row */}
                          <div className="pt-2 border-t border-white/5 flex items-center justify-between gap-2 text-[10px]">
                            <span className="text-zinc-400 font-medium truncate max-w-[200px]" title={club.venue}>
                              🏟️ {club.venue}
                            </span>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {(() => {
                                const externalUrl = club.fcfUrl || (club.fcfClubCode || club.id ? `https://www.fcf.cat/ca/clubs/${club.fcfClubCode || club.id}` : '');
                                if (!externalUrl) return null;
                                return (
                                  <a
                                    href={externalUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="p-1.5 text-zinc-400 hover:text-amber-400 bg-white/5 hover:bg-white/10 rounded-lg transition-colors border border-white/5"
                                    title={`Abrir ficha oficial de ${club.name} en web FCF`}
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                );
                              })()}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectClub(club);
                                  setLiveQuery(club.name);
                                  setActiveTab('liveSearch');
                                  performLiveSearch(club.name);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 font-bold hover:bg-emerald-500 hover:text-black transition-all flex items-center gap-1 cursor-pointer"
                                title="Ver equipos federados de este club"
                              >
                                <Trophy className="w-3 h-3" />
                                <span>Equipos</span>
                              </button>
                              <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-400 font-bold group-hover:bg-amber-500 group-hover:text-black transition-all flex items-center gap-1">
                                <span>Seleccionar</span>
                                <ChevronRight className="w-3 h-3" />
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-20 text-center space-y-3">
                    <Building2 className="w-12 h-12 text-zinc-800 mx-auto animate-pulse" />
                    <h4 className="text-sm font-black text-zinc-300">No se encontraron clubes con ese criterio</h4>
                    <p className="text-xs text-zinc-500 max-w-md mx-auto">
                      Prueba escribiendo el municipio o el código de la FCF, o cambia la delegación en las pestañas superiores.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: LIVE FCF SEARCH VIEW */}
          {activeTab === 'liveSearch' && (
            <div className="flex-1 flex flex-col overflow-hidden w-full">
              {/* LIVE SEARCH STRIP */}
              <div className="p-4 sm:px-8 bg-zinc-900/20 border-b border-zinc-800/50 flex items-center gap-2 shrink-0">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-emerald-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={liveQuery}
                    onChange={(e) => setLiveQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && performLiveSearch(liveQuery)}
                    placeholder="Buscar club por nombre o ID federativo directo en FCF (ej: Escola Futsal Ripoll, 15788, Porqueres)..."
                    className="w-full pl-10 pr-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 font-bold shadow-inner"
                    autoFocus
                  />
                  {liveQuery && (
                    <button
                      onClick={() => setLiveQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-400 hover:text-white"
                    >
                      Limpiar
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => performLiveSearch(liveQuery)}
                  disabled={isLiveLoading || !liveQuery.trim()}
                  className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40 text-white font-black rounded-xl text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
                >
                  {isLiveLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  <span>Buscar FCF</span>
                </button>
              </div>

              {/* LIVE FEEDBACK MSG */}
              {liveFeedbackMsg && (
                <div className="px-4 sm:px-8 py-2 bg-emerald-500/10 text-emerald-300 border-b border-emerald-500/20 text-xs font-bold flex items-center gap-2 shrink-0">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 animate-bounce" />
                  <span>{liveFeedbackMsg}</span>
                </div>
              )}

              {/* LIVE VIEW BODY */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6 scrollbar-thin scrollbar-thumb-zinc-800">
                {isLiveLoading ? (
                  <div className="py-24 text-center space-y-3 text-zinc-400">
                    <Loader2 className="w-10 h-10 animate-spin mx-auto text-emerald-500" />
                    <h4 className="text-sm font-black text-white">Consultando servidores oficiales FCF...</h4>
                    <p className="text-xs text-zinc-500">Estamos extrayendo la información federativa en tiempo real.</p>
                  </div>
                ) : (
                  <>
                    {(selectedLiveClub || selectedLiveCamp) ? (
                      <div className="space-y-6 max-w-4xl mx-auto">
                        
                        {/* SELECTED CLUB SUMMARY CARD */}
                        <div className="p-4 sm:p-6 rounded-2xl bg-zinc-900 border border-emerald-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
                          <div className="flex items-start gap-4 min-w-0">
                            {/* Logo Preview */}
                            <div className="w-16 h-14 rounded-xl bg-zinc-950 border border-zinc-800 p-1 flex items-center justify-center shrink-0">
                              {selectedLiveClub?.FICHERO ? (
                                <img
                                  src={selectedLiveClub.FICHERO.startsWith('http') ? selectedLiveClub.FICHERO : `https://files.fcf.cat/escudos/clubes/escudos/${selectedLiveClub.FICHERO.replace(/^\/+/, '')}`}
                                  alt="Logo"
                                  className="w-full h-full object-contain"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <Shield className="w-7 h-7 text-emerald-400" />
                              )}
                            </div>

                            <div className="min-w-0 space-y-1">
                              <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                Registro Oficial en Vivo FCF
                              </span>
                              <h4 className="text-sm sm:text-base font-black text-white mt-1">
                                {selectedLiveClub?.NOMBRE || teamName || 'Club FCF'}
                              </h4>
                              <p className="text-xs text-zinc-400 font-medium">
                                {selectedLiveClub?.LOCALIDAD || 'Municipio'} • {selectedLiveClub?.PROVINCIA || 'Cataluña'}
                              </p>
                            </div>
                          </div>

                          <button
                            onClick={handleLiveImportAll}
                            className="w-full md:w-auto px-5 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black rounded-xl text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-950/40 cursor-pointer active:scale-95 transition-all self-stretch md:self-auto shrink-0"
                          >
                            <Sparkles className="w-4 h-4 text-emerald-200" />
                            <span>Importar Todo a Equipo</span>
                          </button>
                        </div>

                        {/* DETECTED SHIELD & VENUE DATA CARDS */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          
                          {/* ESCUDO CARD */}
                          <div className="p-4 rounded-xl bg-black/40 border border-zinc-800 space-y-3 flex flex-col justify-between">
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] uppercase font-black tracking-wider text-zinc-400 flex items-center gap-1.5">
                                  <Shield className="w-3.5 h-3.5 text-amber-400" /> Escudo Oficial
                                </span>
                                {selectedLiveClub?.FICHERO && (
                                  <button
                                    onClick={handleLiveImportLogoOnly}
                                    className="text-[10px] font-black text-emerald-400 hover:text-emerald-300 underline cursor-pointer"
                                  >
                                    Aplicar Escudo
                                  </button>
                                )}
                              </div>
                              <p className="text-xs font-bold text-white">
                                {selectedLiveClub?.FICHERO ? 'Logotipo de alta resolución disponible' : 'No disponible'}
                              </p>
                              {selectedLiveClub?.FICHERO && (
                                <p className="text-[10px] text-zinc-500 truncate font-mono">
                                  {selectedLiveClub.FICHERO}
                                </p>
                              )}
                            </div>
                            <div className="pt-2 flex justify-end">
                              {selectedLiveClub?.FICHERO && (
                                <button
                                  onClick={handleLiveImportLogoOnly}
                                  className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-black text-amber-400 transition-colors"
                                >
                                  Usar solo Escudo
                                </button>
                              )}
                            </div>
                          </div>

                          {/* VENUE / CAMPS CARD */}
                          <div className="p-4 rounded-xl bg-black/40 border border-zinc-800 space-y-3 flex flex-col justify-between">
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] uppercase font-black tracking-wider text-zinc-400 flex items-center gap-1.5">
                                  <MapPin className="w-3.5 h-3.5 text-emerald-400" /> Pabellón / Pista de juego
                                </span>
                                {selectedLiveCamp && (
                                  <button
                                    onClick={handleLiveImportVenueOnly}
                                    className="text-[10px] font-black text-emerald-400 hover:text-emerald-300 underline cursor-pointer"
                                  >
                                    Aplicar Pista
                                  </button>
                                )}
                              </div>
                              <p className="text-xs font-bold text-white truncate">
                                {selectedLiveCamp?.nombre || selectedLiveClub?.DOMICILIO || 'No registrado'}
                              </p>
                              {selectedLiveCamp?.direccion && (
                                <p className="text-[11px] text-zinc-400 truncate">
                                  {selectedLiveCamp.direccion}, {selectedLiveCamp.localidad}
                                </p>
                              )}
                              {selectedLiveCamp?.latitud && (
                                <p className="text-[10px] font-mono text-emerald-400">
                                  GPS: {selectedLiveCamp.latitud}, {selectedLiveCamp.longitud}
                                </p>
                              )}
                            </div>
                            <div className="pt-2 flex justify-end">
                              {selectedLiveCamp && (
                                <button
                                  onClick={handleLiveImportVenueOnly}
                                  className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-black text-emerald-300 transition-colors"
                                >
                                  Usar solo Pista
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* CLUB TEAMS LIST (EQUIPOS FEDERADOS) */}
                        {clubTeams.length > 0 && (
                          <div className="p-4 sm:p-5 rounded-2xl bg-zinc-900 border border-emerald-500/30 space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs uppercase font-black tracking-wider text-emerald-400 flex items-center gap-2">
                                <Trophy className="w-4 h-4 text-emerald-400" /> Equipos Federados del Club ({clubTeams.length})
                              </span>
                              <span className="text-[10px] text-zinc-400">Haz clic para importar equipo, categoría y escudo</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto pr-1">
                              {clubTeams.map((team, idx) => {
                                const teamName = team.NOMBRE || team.name || team.equip || `Equipo ${idx + 1}`;
                                const teamCat = team.CATEGORIA || team.categoria || team.category || '';
                                const teamLetter = team.LETRA || team.letra || team.letter || '';
                                return (
                                  <div 
                                    key={`club_team_item_${idx}`}
                                    onClick={() => handleImportTeam(team)}
                                    className="p-3 rounded-xl bg-black/60 hover:bg-emerald-950/40 border border-zinc-800 hover:border-emerald-500/50 transition-all cursor-pointer flex items-center justify-between gap-2 group"
                                  >
                                    <div className="min-w-0">
                                      <p className="text-xs font-black text-white group-hover:text-emerald-300 truncate">{teamName}</p>
                                      <p className="text-[10px] text-zinc-400 font-medium">
                                        {teamCat ? `${teamCat} ` : ''}{teamLetter ? `(${teamLetter})` : ''}
                                      </p>
                                    </div>
                                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-[10px] font-black shrink-0 group-hover:bg-emerald-500 group-hover:text-black transition-colors">
                                      Importar
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* ALTERNATIVE CLUBS & CAMPS LIST */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-zinc-900">
                          {/* Clubs List */}
                          {liveClubs.length > 1 && (
                            <div className="space-y-2">
                              <span className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">
                                Otros clubes sugeridos ({liveClubs.length})
                              </span>
                              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                                {liveClubs.map((club, idx) => (
                                  <button
                                    key={`live_club_${club.id}_${idx}`}
                                    onClick={() => handleSelectLiveClub(club)}
                                    className="w-full text-left p-3 rounded-xl bg-zinc-900/60 hover:bg-zinc-900 text-xs text-white border border-zinc-800 hover:border-emerald-500/30 truncate block transition-all font-bold"
                                  >
                                    🏢 {club.name} ({club.location})
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Camps/Canchas List */}
                          {liveCamps.length > 1 && (
                            <div className="space-y-2">
                              <span className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">
                                Otros pabellones sugeridos ({liveCamps.length})
                              </span>
                              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                                {liveCamps.map((camp, idx) => (
                                  <button
                                    key={`live_camp_${camp.id}_${idx}`}
                                    onClick={() => handleSelectLiveCamp(camp)}
                                    className="w-full text-left p-3 rounded-xl bg-zinc-900/60 hover:bg-zinc-900 text-xs text-white border border-zinc-800 hover:border-emerald-500/30 truncate block transition-all font-bold"
                                  >
                                    🏟️ {camp.name} ({camp.address})
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="py-24 text-center space-y-3 max-w-md mx-auto">
                        <Shield className="w-12 h-12 text-zinc-800 mx-auto" />
                        <h4 className="text-sm font-black text-zinc-400">¿Quieres buscar un club en directo?</h4>
                        <p className="text-xs text-zinc-500 leading-relaxed">
                          Escribe el nombre del club o municipio arriba y presiona <strong className="text-white">Buscar FCF</strong>. Extraeremos escudo, datos de pista, GPS y mucho más directamente de la federación.
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

        </div>

        {/* FOOTER */}
        <div className="p-4 sm:px-8 bg-zinc-900 border-t border-zinc-800 flex items-center justify-between text-xs text-zinc-400 shrink-0">
          <span className="flex items-center gap-1.5 min-w-0">
            <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="truncate">Todos los datos e imágenes se obtienen de la Federació Catalana de Futbol</span>
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-black transition-colors cursor-pointer shrink-0"
          >
            Cerrar
          </button>
        </div>

      </div>
    </div>
  );
};
