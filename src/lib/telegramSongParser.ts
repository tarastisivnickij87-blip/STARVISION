// Pure shared parser & country normalizer for Telegram channel posts & Telegram Desktop JSON exports
// Used on both server (live sync) and client (historical archive import & country repair)

import { normalizeIsoAlpha2 } from './countryIsoMap';

export interface ParsedTelegramSong {
  id: string;
  messageId: number;
  countryCode: string;
  countryNameUk: string;
  countryNameEn: string;
  artist: string;
  songTitle: string;
  duration: string;
  season?: string;
  year?: string;
  rank?: number;
  points?: number;
  juryPoints?: number;
  telePoints?: number;
  audioProxyUrl?: string;
  postUrl?: string;
  publishedAt: string;
}

export interface CountryLookupEntry {
  code: string;
  uk: string;
  en: string;
  aliases?: string[];
}

export const COUNTRY_LOOKUP: CountryLookupEntry[] = [
  // Core Eurovision / StarVision + Europe
  { code: 'UA', uk: 'Україна', en: 'Ukraine', aliases: ['Украины', 'Украина', 'України', 'Україною', 'Україні', 'Юкрейн'] },
  { code: 'TR', uk: 'Туреччина', en: 'Turkey', aliases: ['Туреччини', 'Туреччині', 'Турция', 'Turkiye', 'Türkiye'] },
  { code: 'PL', uk: 'Польща', en: 'Poland', aliases: ['Польщі', 'Польша', 'Польши'] },
  { code: 'IT', uk: 'Італія', en: 'Italy', aliases: ['Італії', 'Италия', 'Италии'] },
  { code: 'ES', uk: 'Іспанія', en: 'Spain', aliases: ['Іспанії', 'Испания', 'Испании'] },
  { code: 'FR', uk: 'Франція', en: 'France', aliases: ['Франції', 'Франция', 'Франции'] },
  { code: 'DE', uk: 'Німеччина', en: 'Germany', aliases: ['Німеччини', 'Німеччині', 'Германия', 'Германии', 'Deutschland'] },
  { code: 'GB', uk: 'Велика Британія', en: 'United Kingdom', aliases: ['Великобританія', 'Великої Британії', 'Британія', 'Великобритания', 'Great Britain', 'Britain', 'U.K.'] },
  { code: 'ENG', uk: 'Англія', en: 'England', aliases: ['Англії', 'Англия', 'Англии'] },
  { code: 'SCT', uk: 'Шотландія', en: 'Scotland', aliases: ['Шотландії', 'Шотландия'] },
  { code: 'WLS', uk: 'Уельс', en: 'Wales', aliases: ['Вейлс', 'Уельсу', 'Уэльс'] },
  { code: 'SE', uk: 'Швеція', en: 'Sweden', aliases: ['Швеції', 'Швеция', 'Швеции'] },
  { code: 'NO', uk: 'Норвегія', en: 'Norway', aliases: ['Норвегії', 'Норвегия', 'Норвегии'] },
  { code: 'FI', uk: 'Фінляндія', en: 'Finland', aliases: ['Фінляндії', 'Финляндия', 'Финляндии'] },
  { code: 'NL', uk: 'Нідерланди', en: 'Netherlands', aliases: ['Нідерландів', 'Голландія', 'Голандія', 'Нидерланды', 'Нидерландов', 'Holland', 'The Netherlands'] },
  { code: 'GR', uk: 'Греція', en: 'Greece', aliases: ['Греції', 'Греция', 'Греции', 'Hellas'] },
  { code: 'PT', uk: 'Португалія', en: 'Portugal', aliases: ['Португалії', 'Португалия'] },
  { code: 'AT', uk: 'Австрія', en: 'Austria', aliases: ['Австрії', 'Австрия'] },
  { code: 'CH', uk: 'Швейцарія', en: 'Switzerland', aliases: ['Швейцарії', 'Швейцария'] },
  { code: 'CZ', uk: 'Чехія', en: 'Czechia', aliases: ['Чехії', 'Чеська Республіка', 'Чехия', 'Czech Republic', 'Checkia', 'Chechia'] },
  { code: 'IE', uk: 'Ірландія', en: 'Ireland', aliases: ['Ірландії', 'Ирландия'] },
  { code: 'GE', uk: 'Грузія', en: 'Georgia', aliases: ['Грузії', 'Грузия', 'Сакартвело'] },
  { code: 'AM', uk: 'Вірменія', en: 'Armenia', aliases: ['Вірменії', 'Армения'] },
  { code: 'AZ', uk: 'Азербайджан', en: 'Azerbaijan', aliases: ['Азербайджану', 'Азербайджані'] },
  { code: 'IL', uk: 'Ізраїль', en: 'Israel', aliases: ['Ізраїлю', 'Израиль'] },
  { code: 'HR', uk: 'Хорватія', en: 'Croatia', aliases: ['Хорватії', 'Хорватия'] },
  { code: 'RS', uk: 'Сербія', en: 'Serbia', aliases: ['Сербії', 'Сербия'] },
  { code: 'RO', uk: 'Румунія', en: 'Romania', aliases: ['Румунії', 'Румыния'] },
  { code: 'BG', uk: 'Болгарія', en: 'Bulgaria', aliases: ['Болгарії', 'Болгария'] },
  { code: 'LT', uk: 'Литва', en: 'Lithuania', aliases: ['Литви', 'Литві'] },
  { code: 'LV', uk: 'Латвія', en: 'Latvia', aliases: ['Латвії', 'Латвия'] },
  { code: 'EE', uk: 'Естонія', en: 'Estonia', aliases: ['Естонії', 'Эстония'] },
  { code: 'MD', uk: 'Молдова', en: 'Moldova', aliases: ['Молдови', 'Молдавія', 'Молдавия'] },
  { code: 'BE', uk: 'Бельгія', en: 'Belgium', aliases: ['Бельгії', 'Бельгия'] },
  { code: 'DK', uk: 'Данія', en: 'Denmark', aliases: ['Данії', 'Дания'] },
  { code: 'IS', uk: 'Ісландія', en: 'Iceland', aliases: ['Ісландії', 'Исландия'] },
  { code: 'CY', uk: 'Кіпр', en: 'Cyprus', aliases: ['Кіпру', 'Кипр'] },
  { code: 'MT', uk: 'Мальта', en: 'Malta', aliases: ['Мальти', 'Мальты'] },
  { code: 'SI', uk: 'Словенія', en: 'Slovenia', aliases: ['Словенії', 'Словения'] },
  { code: 'SK', uk: 'Словаччина', en: 'Slovakia', aliases: ['Словаччини', 'Словакия'] },
  { code: 'HU', uk: 'Угорщина', en: 'Hungary', aliases: ['Угорщини', 'Венгрия'] },
  { code: 'AL', uk: 'Албанія', en: 'Albania', aliases: ['Албанії', 'Албания'] },
  { code: 'ME', uk: 'Чорногорія', en: 'Montenegro', aliases: ['Чорногорії', 'Черногория'] },
  { code: 'LU', uk: 'Люксембург', en: 'Luxembourg', aliases: ['Люксембургу', 'Люксембурга'] },
  { code: 'LI', uk: 'Ліхтенштейн', en: 'Liechtenstein', aliases: ['Ліхтенштейну', 'Лихтенштейн', 'Lieghtenstein', 'Lichtenstein'] },
  { code: 'SM', uk: 'Сан-Марино', en: 'San Marino', aliases: ['Сан Марино'] },
  { code: 'MK', uk: 'Північна Македонія', en: 'North Macedonia', aliases: ['Македонія', 'Північної Македонії', 'Македонії', 'Macedonia', 'Северная Македония'] },
  { code: 'BA', uk: 'Боснія і Герцеговина', en: 'Bosnia and Herzegovina', aliases: ['Боснія', 'Боснія та Герцеговина', 'Bosnia', 'Босния'] },
  { code: 'MC', uk: 'Монако', en: 'Monaco', aliases: ['Монако'] },
  { code: 'AD', uk: 'Андорра', en: 'Andorra', aliases: ['Андорри', 'Андорры', 'Андора'] },
  { code: 'VA', uk: 'Ватикан', en: 'Vatican City', aliases: ['Vatican', 'Holy See'] },
  { code: 'XK', uk: 'Косово', en: 'Kosovo', aliases: ['Косова'] },
  { code: 'GG', uk: 'Гернсі', en: 'Guernsey', aliases: ['Гернси', 'Острів Гернсі'] },
  { code: 'JE', uk: 'Джерсі', en: 'Jersey', aliases: ['Джерси', 'Острів Джерсі'] },
  { code: 'IM', uk: 'Острів Мен', en: 'Isle of Man', aliases: ['О. Мен'] },
  { code: 'FO', uk: 'Фарерські острови', en: 'Faroe Islands', aliases: ['Фарери'] },
  { code: 'GI', uk: 'Гібралтар', en: 'Gibraltar', aliases: ['Гибралтар'] },
  { code: 'GL', uk: 'Гренландія', en: 'Greenland', aliases: ['Гренландия'] },
  { code: 'BY', uk: 'Білорусь', en: 'Belarus', aliases: ['Білорусі', 'Білорусія', 'Беларусь'] },
  { code: 'RU', uk: 'Росія', en: 'Russia', aliases: ['Росії', 'Россия'] },

  // Americas & Caribbean
  { code: 'US', uk: 'США', en: 'United States', aliases: ['Сполучені Штати', 'С.Ш.А.', 'USA', 'America', 'Америка', 'United States of America'] },
  { code: 'CA', uk: 'Канада', en: 'Canada', aliases: ['Канади', 'Канады'] },
  { code: 'MX', uk: 'Мексика', en: 'Mexico', aliases: ['Мексики', 'Мексики'] },
  { code: 'CR', uk: 'Коста-Рика', en: 'Costa Rica', aliases: ['Коста-Ріка', 'Коста-Ріко', 'Коста Ріко', 'Коста Рика', 'Коста Рико', 'Коста-Рики', 'Costarico', 'Costarica'] },
  { code: 'LC', uk: 'Сент-Люсія', en: 'Saint Lucia', aliases: ['Сент Люсія', 'Сент-Люсії', 'Сент-Люсия', 'St Lucia', 'St. Lucia', 'Sanit Lucia', 'Sanita Lucia'] },
  { code: 'PR', uk: 'Пуерто-Рико', en: 'Puerto Rico', aliases: ['Пуерто-Ріко', 'Пуерто Рико', 'Пуэрто-Рико'] },
  { code: 'CU', uk: 'Куба', en: 'Cuba', aliases: ['Куби', 'Кубы'] },
  { code: 'DO', uk: 'Домініканська Республіка', en: 'Dominican Republic', aliases: ['Домінікана', 'Доминикана'] },
  { code: 'JM', uk: 'Ямайка', en: 'Jamaica', aliases: ['Ямайки'] },
  { code: 'HT', uk: 'Гаїті', en: 'Haiti', aliases: ['Гаити'] },
  { code: 'BS', uk: 'Багамські Острови', en: 'Bahamas', aliases: ['Багами', 'The Bahamas'] },
  { code: 'BB', uk: 'Барбадос', en: 'Barbados' },
  { code: 'TT', uk: 'Тринідад і Тобаго', en: 'Trinidad and Tobago', aliases: ['Тринідад'] },
  { code: 'AG', uk: 'Антигуа і Барбуда', en: 'Antigua and Barbuda' },
  { code: 'DM', uk: 'Домініка', en: 'Dominica' },
  { code: 'GD', uk: 'Гренада', en: 'Grenada' },
  { code: 'KN', uk: 'Сент-Кіттс і Невіс', en: 'Saint Kitts and Nevis' },
  { code: 'VC', uk: 'Сент-Вінсент і Гренадини', en: 'Saint Vincent and the Grenadines' },
  { code: 'BZ', uk: 'Беліз', en: 'Belize', aliases: ['Белиз'] },
  { code: 'GT', uk: 'Гватемала', en: 'Guatemala', aliases: ['Гватемали'] },
  { code: 'HN', uk: 'Гондурас', en: 'Honduras' },
  { code: 'SV', uk: 'Сальвадор', en: 'El Salvador' },
  { code: 'NI', uk: 'Нікарагуа', en: 'Nicaragua', aliases: ['Никарагуа'] },
  { code: 'PA', uk: 'Панама', en: 'Panama', aliases: ['Панами'] },
  { code: 'BR', uk: 'Бразилія', en: 'Brazil', aliases: ['Бразилії', 'Бразилия'] },
  { code: 'AR', uk: 'Аргентина', en: 'Argentina', aliases: ['Аргентини', 'Аргентины'] },
  { code: 'CO', uk: 'Колумбія', en: 'Colombia', aliases: ['Колумбії', 'Колумбия'] },
  { code: 'CL', uk: 'Чилі', en: 'Chile', aliases: ['Чили'] },
  { code: 'PE', uk: 'Перу', en: 'Peru' },
  { code: 'VE', uk: 'Венесуела', en: 'Venezuela', aliases: ['Венесуели'] },
  { code: 'EC', uk: 'Еквадор', en: 'Ecuador', aliases: ['Эквадор'] },
  { code: 'BO', uk: 'Болівія', en: 'Bolivia', aliases: ['Боливия'] },
  { code: 'PY', uk: 'Парагвай', en: 'Paraguay' },
  { code: 'UY', uk: 'Уругвай', en: 'Uruguay' },
  { code: 'GY', uk: 'Гаяна', en: 'Guyana', aliases: ['Гайана'] },
  { code: 'SR', uk: 'Суринам', en: 'Suriname' },
  { code: 'GF', uk: 'Французька Гвіана', en: 'French Guiana', aliases: ['Гвіана'] },
  { code: 'AW', uk: 'Аруба', en: 'Aruba' },

  // Asia & Middle East
  { code: 'VN', uk: "В'єтнам", en: 'Vietnam', aliases: ["В'єтнаму", 'Вєтнам', 'Вьетнам', 'Viet Nam'] },
  { code: 'JP', uk: 'Японія', en: 'Japan', aliases: ['Японії', 'Япония'] },
  { code: 'KR', uk: 'Південна Корея', en: 'South Korea', aliases: ['Південної Кореї', 'Корея', 'Пд. Корея', 'Южная Корея', 'Republic of Korea', 'Korea'] },
  { code: 'KP', uk: 'Північна Корея', en: 'North Korea', aliases: ['КНДР', 'Северная Корея'] },
  { code: 'CN', uk: 'Китай', en: 'China', aliases: ['Китаю', 'Китая', 'КНР'] },
  { code: 'TW', uk: 'Тайвань', en: 'Taiwan', aliases: ['Тайваню'] },
  { code: 'HK', uk: 'Гонконг', en: 'Hong Kong', aliases: ['Гонконгу'] },
  { code: 'MO', uk: 'Макао', en: 'Macao', aliases: ['Макау', 'Macau'] },
  { code: 'TH', uk: 'Таїланд', en: 'Thailand', aliases: ['Таїланду', 'Тайланд', 'Таиланд'] },
  { code: 'ID', uk: 'Індонезія', en: 'Indonesia', aliases: ['Індонезії', 'Индонезия'] },
  { code: 'PH', uk: 'Філіппіни', en: 'Philippines', aliases: ['Філіппін', 'Филиппины'] },
  { code: 'MY', uk: 'Малайзія', en: 'Malaysia', aliases: ['Малайзії', 'Малайзия'] },
  { code: 'SG', uk: 'Сінгапур', en: 'Singapore', aliases: ['Сінгапуру', 'Сингапур'] },
  { code: 'BN', uk: 'Бруней', en: 'Brunei', aliases: ['Брунею', 'Brunei Darussalam'] },
  { code: 'LA', uk: 'Лаос', en: 'Laos', aliases: ['Лаосу'] },
  { code: 'KH', uk: 'Камбоджа', en: 'Cambodia', aliases: ['Камбоджі'] },
  { code: 'MM', uk: "М'янма", en: 'Myanmar', aliases: ['Бірма', 'Мянма', 'Burma'] },
  { code: 'TL', uk: 'Східний Тимор', en: 'Timor-Leste', aliases: ['Тимор', 'East Timor'] },
  { code: 'IN', uk: 'Індія', en: 'India', aliases: ['Індії', 'Индия'] },
  { code: 'PK', uk: 'Пакистан', en: 'Pakistan', aliases: ['Пакистану'] },
  { code: 'BD', uk: 'Бангладеш', en: 'Bangladesh' },
  { code: 'LK', uk: 'Шрі-Ланка', en: 'Sri Lanka', aliases: ['Шрі Ланка'] },
  { code: 'NP', uk: 'Непал', en: 'Nepal', aliases: ['Непалу'] },
  { code: 'BT', uk: 'Бутан', en: 'Bhutan' },
  { code: 'MV', uk: 'Мальдіви', en: 'Maldives', aliases: ['Мальдивы'] },
  { code: 'MN', uk: 'Монголія', en: 'Mongolia', aliases: ['Монголії', 'Монголия'] },
  { code: 'KZ', uk: 'Казахстан', en: 'Kazakhstan', aliases: ['Казахстану'] },
  { code: 'UZ', uk: 'Узбекистан', en: 'Uzbekistan', aliases: ['Узбекистану'] },
  { code: 'KG', uk: 'Киргизстан', en: 'Kyrgyzstan', aliases: ['Киргизстану', 'Киргизія', 'Кыргызстан'] },
  { code: 'TJ', uk: 'Таджикистан', en: 'Tajikistan', aliases: ['Таджикистану'] },
  { code: 'TM', uk: 'Туркменістан', en: 'Turkmenistan', aliases: ['Туркменістану', 'Туркменистан'] },
  { code: 'AF', uk: 'Афганістан', en: 'Afghanistan', aliases: ['Афганистан'] },
  { code: 'IR', uk: 'Іран', en: 'Iran', aliases: ['Ірану', 'Иран'] },
  { code: 'IQ', uk: 'Ірак', en: 'Iraq', aliases: ['Іраку', 'Ирак'] },
  { code: 'LB', uk: 'Ліван', en: 'Lebanon', aliases: ['Лівану', 'Ливан'] },
  { code: 'JO', uk: 'Йорданія', en: 'Jordan', aliases: ['Иордания'] },
  { code: 'SY', uk: 'Сирія', en: 'Syria', aliases: ['Сирия'] },
  { code: 'PS', uk: 'Палестина', en: 'Palestine', aliases: ['Палестини'] },
  { code: 'SA', uk: 'Саудівська Аравія', en: 'Saudi Arabia', aliases: ['Саудовская Аравия'] },
  { code: 'AE', uk: 'ОАЕ', en: 'United Arab Emirates', aliases: ['Арабські Емірати', 'Емірати', 'UAE', 'Emirates'] },
  { code: 'QA', uk: 'Катар', en: 'Qatar', aliases: ['Катару'] },
  { code: 'KW', uk: 'Кувейт', en: 'Kuwait' },
  { code: 'BH', uk: 'Бахрейн', en: 'Bahrain' },
  { code: 'OM', uk: 'Оман', en: 'Oman', aliases: ['Оману'] },
  { code: 'YE', uk: 'Ємен', en: 'Yemen', aliases: ['Йемен'] },

  // Oceania
  { code: 'AU', uk: 'Австралія', en: 'Australia', aliases: ['Австралії', 'Австралия'] },
  { code: 'NZ', uk: 'Нова Зеландія', en: 'New Zealand', aliases: ['Нової Зеландії', 'Новая Зеландия'] },
  { code: 'FJ', uk: 'Фіджі', en: 'Fiji', aliases: ['Фиджи'] },
  { code: 'PG', uk: 'Папуа Нова Гвінея', en: 'Papua New Guinea' },
  { code: 'WS', uk: 'Самоа', en: 'Samoa' },
  { code: 'TO', uk: 'Тонга', en: 'Tonga' },
  { code: 'VU', uk: 'Вануату', en: 'Vanuatu' },
  { code: 'SB', uk: 'Соломонові Острови', en: 'Solomon Islands' },

  // Africa
  { code: 'EG', uk: 'Єгипет', en: 'Egypt', aliases: ['Єгипту', 'Египет'] },
  { code: 'MA', uk: 'Марокко', en: 'Morocco', aliases: ['Мароко'] },
  { code: 'TN', uk: 'Туніс', en: 'Tunisia', aliases: ['Тунісу', 'Тунис'] },
  { code: 'DZ', uk: 'Алжир', en: 'Algeria', aliases: ['Алжиру'] },
  { code: 'LY', uk: 'Лівія', en: 'Libya', aliases: ['Ливия'] },
  { code: 'NG', uk: 'Нігерія', en: 'Nigeria', aliases: ['Нігерії', 'Нигерия'] },
  { code: 'ZA', uk: 'ПАР', en: 'South Africa', aliases: ['Південна Африка', 'Південно-Африканська Республіка', 'ЮАР'] },
  { code: 'KE', uk: 'Кенія', en: 'Kenya', aliases: ['Кения'] },
  { code: 'ET', uk: 'Ефіопія', en: 'Ethiopia', aliases: ['Эфиопия'] },
  { code: 'GH', uk: 'Гана', en: 'Ghana', aliases: ['Гана'] },
  { code: 'CI', uk: "Кот-д'Івуар", en: "Cote d'Ivoire", aliases: ['Кот дІвуар', "Côte d'Ivoire", 'Ivory Coast'] },
  { code: 'SN', uk: 'Сенегал', en: 'Senegal', aliases: ['Сенегалу'] },
  { code: 'CM', uk: 'Камерун', en: 'Cameroon' },
  { code: 'TZ', uk: 'Танзанія', en: 'Tanzania' },
  { code: 'UG', uk: 'Уганда', en: 'Uganda' },
  { code: 'AO', uk: 'Ангола', en: 'Angola' },
  { code: 'MZ', uk: 'Мозамбік', en: 'Mozambique' },
  { code: 'MG', uk: 'Мадагаскар', en: 'Madagascar' },
  { code: 'MU', uk: 'Маврикій', en: 'Mauritius' },
  { code: 'SC', uk: 'Сейшельські Острови', en: 'Seychelles', aliases: ['Сейшели'] },
  { code: 'CV', uk: 'Кабо-Верде', en: 'Cape Verde', aliases: ['Cabo Verde'] },
  { code: 'ZW', uk: 'Зімбабве', en: 'Zimbabwe' },
  { code: 'ZM', uk: 'Замбія', en: 'Zambia' },
  { code: 'BW', uk: 'Ботсвана', en: 'Botswana' },
  { code: 'NA', uk: 'Намібія', en: 'Namibia' },
  { code: 'SD', uk: 'Судан', en: 'Sudan' },
  { code: 'SS', uk: 'Південний Судан', en: 'South Sudan' },
  { code: 'SO', uk: 'Сомалі', en: 'Somalia' },
  { code: 'RW', uk: 'Руанда', en: 'Rwanda' },
  { code: 'ML', uk: 'Малі', en: 'Mali', aliases: ['Мали'] },
  { code: 'TD', uk: 'Чад', en: 'Chad' },
  { code: 'CD', uk: 'ДР Конго', en: 'DR Congo', aliases: ['Конго', 'Democratic Republic of the Congo'] },
  { code: 'CG', uk: 'Республіка Конго', en: 'Republic of the Congo' },
];

const BY_CODE = new Map<string, CountryLookupEntry>(
  COUNTRY_LOOKUP.map((c) => [c.code.toUpperCase(), c])
);

const SUBDIVISION_FLAG_REGEX = /\u{1F3F4}([\u{E0061}-\u{E007A}]{2,6})\u{E007F}/u;
const REGIONAL_PAIR_REGEX = /[\u{1F1E6}-\u{1F1FF}]{2}/u;

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeForCountrySearch(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[’`ʼ]/g, "'")
    .replace(/[\u00A0\u200B-\u200D]/g, ' ');
}

interface CompiledAliasRule {
  entry: CountryLookupEntry;
  term: string;
  regex: RegExp;
}

// Common words in Ukrainian/Russian that also happen to be short country names — require exact case
const CASE_SENSITIVE_TERMS = new Set(['ПАР', 'ЮАР', 'Малі', 'Мали', 'Оман', 'Чад', 'Перу']);

const COMPILED_ALIAS_RULES: CompiledAliasRule[] = (() => {
  const rows: Array<{ entry: CountryLookupEntry; rawTerm: string; term: string; caseSensitive: boolean }> = [];
  for (const entry of COUNTRY_LOOKUP) {
    const terms = [entry.uk, entry.en, ...(entry.aliases || [])];
    for (const raw of terms) {
      const cleanRaw = raw.replace(/[’`ʼ]/g, "'").replace(/[\u00A0\u200B-\u200D]/g, ' ').trim();
      const term = normalizeForCountrySearch(raw).trim();
      if (term.length < 3) continue; // avoid dangerous 2-letter word collisions
      rows.push({
        entry,
        rawTerm: cleanRaw,
        term,
        caseSensitive: CASE_SENSITIVE_TERMS.has(cleanRaw),
      });
    }
  }
  // Longer aliases win ties at the same starting position ("Південна Корея" before "Корея")
  rows.sort((a, b) => b.term.length - a.term.length);
  return rows.map((r) => ({
    entry: r.entry,
    term: r.term,
    regex: new RegExp(
      `(?<![\\p{L}\\p{N}])${escapeRegExp(r.caseSensitive ? r.rawTerm : r.term)}(?![\\p{L}\\p{N}])`,
      r.caseSensitive ? 'u' : 'iu'
    ),
  }));
})();

export function getCountryByCode(code: string): CountryLookupEntry | null {
  const clean = normalizeIsoAlpha2(code);
  if (!clean) return null;
  return BY_CODE.get(clean) || null;
}

export function flagEmojiToCode(text: string): string | null {
  const sub = text.match(SUBDIVISION_FLAG_REGEX);
  const match = text.match(REGIONAL_PAIR_REGEX);

  const subIdx = sub && sub.index !== undefined ? sub.index : Infinity;
  const regIdx = match && match.index !== undefined ? match.index : Infinity;

  if (sub && subIdx <= regIdx) {
    const decoded = Array.from(sub[1])
      .map((ch) => String.fromCharCode(ch.codePointAt(0)! - 0xe0000))
      .join('')
      .toLowerCase();
    if (decoded === 'gbeng') return 'ENG';
    if (decoded === 'gbsct') return 'SCT';
    if (decoded === 'gbwls') return 'WLS';
  }

  if (!match) return null;
  const chars = Array.from(match[0]);
  if (chars.length !== 2) return null;
  const a = chars[0].codePointAt(0)! - 0x1f1e6 + 65;
  const b = chars[1].codePointAt(0)! - 0x1f1e6 + 65;
  const rawCode = String.fromCharCode(a, b);
  return /^[A-Z]{2}$/.test(rawCode) ? normalizeIsoAlpha2(rawCode) : null;
}

function stripFlags(text: string): string {
  return text
    .replace(/\u{1F3F4}[\u{E0061}-\u{E007A}]{2,6}\u{E007F}/gu, '')
    .replace(/\u{1F3F4}/gu, '')
    .replace(/[\u{1F1E6}-\u{1F1FF}]{2}/gu, '');
}

export function findCountryMatch(text: string): CountryLookupEntry | null {
  if (!text || !text.trim()) return null;

  const flagCode = flagEmojiToCode(text);
  if (flagCode) {
    const byFlag = getCountryByCode(flagCode);
    if (byFlag) return byFlag;
    return { code: flagCode, uk: flagCode, en: flagCode };
  }

  const cleanedText = text.replace(/[’`ʼ]/g, "'").replace(/[\u00A0\u200B-\u200D]/g, ' ');
  let bestEntry: CountryLookupEntry | null = null;
  let bestIndex = Infinity;
  let bestLen = -1;

  for (const rule of COMPILED_ALIAS_RULES) {
    const m = rule.regex.exec(cleanedText);
    if (!m) continue;
    const idx = m.index;
    const len = rule.term.length;
    if (idx < bestIndex || (idx === bestIndex && len > bestLen)) {
      bestEntry = rule.entry;
      bestIndex = idx;
      bestLen = len;
      if (idx === 0 && len >= 10) break; // unambiguous match right at start
    }
  }
  if (bestEntry) return bestEntry;

  // Fallback for exact 2-4 letter code when input itself is e.g. "ПАР", "США", "ОАЕ", "UA"
  const compact = text.trim();
  if (/^[A-Za-zА-Яа-яІіЇїЄєҐґ]{2,4}$/.test(compact)) {
    const upper = normalizeIsoAlpha2(compact);
    const byCode = getCountryByCode(upper);
    if (byCode) return byCode;
    const upperRaw = compact.toUpperCase();
    for (const c of COUNTRY_LOOKUP) {
      if (c.uk.toUpperCase() === upperRaw || c.en.toUpperCase() === upperRaw) {
        return c;
      }
    }
  }

  return null;
}

/**
 * Resolves and repairs a stored or parsed country descriptor (e.g. code "LC" + nameUk "LC",
 * code "UK" -> "GB", code "XX" + nameUk "Коста Ріко" -> { code: "CR", uk: "Коста-Рика", en: "Costa Rica" }).
 */
export function resolveCountryEntry(input: {
  code?: string;
  nameUk?: string;
  nameEn?: string;
}): { code: string; uk: string; en: string } {
  const cleanCode = normalizeIsoAlpha2(input.code || '');
  const rawUk = (input.nameUk || '').trim();
  const rawEn = (input.nameEn || '').trim();

  const isGenericName = (s: string) => {
    const low = s.toLowerCase();
    return (
      !s ||
      low === 'xx' ||
      low === 'учасник' ||
      low === 'entry' ||
      /^[a-z]{2,4}$/i.test(s)
    );
  };

  const byCode = cleanCode && cleanCode !== 'XX' ? getCountryByCode(cleanCode) : null;
  const byUk = !isGenericName(rawUk) ? findCountryMatch(rawUk) : null;
  const byEn = !byUk && !isGenericName(rawEn) ? findCountryMatch(rawEn) : null;
  const byName = byUk || byEn;

  if (byName && (!byCode || cleanCode === 'XX' || byCode.code === byName.code || byName.code === 'ENG' || byName.code === 'SCT' || byName.code === 'WLS')) {
    return { code: byName.code, uk: byName.uk, en: byName.en };
  }
  if (byCode) {
    return { code: byCode.code, uk: byCode.uk, en: byCode.en };
  }
  return {
    code: cleanCode || 'XX',
    uk: rawUk || cleanCode || 'Учасник',
    en: rawEn || rawUk || cleanCode || 'Entry',
  };
}

const ROMAN_SEASON_MAP: Record<string, string> = {
  I: '01',
  II: '02',
  III: '03',
  IV: '04',
  V: '05',
  VI: '06',
  VII: '07',
  VIII: '08',
  IX: '09',
  X: '10',
};

function safeIsoDate(raw?: string | number): string {
  if (raw !== undefined && raw !== null && raw !== '') {
    const d = new Date(raw);
    if (Number.isFinite(d.getTime())) {
      return d.toISOString();
    }
  }
  return new Date().toISOString();
}

function safeYearFromIso(iso: string): string {
  const d = new Date(iso);
  if (Number.isFinite(d.getTime())) {
    const yr = d.getFullYear();
    if (yr >= 2015 && yr <= 2035) return String(yr);
  }
  return String(new Date().getFullYear());
}

export function formatDurationSec(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '03:00';
  const s = Math.floor(seconds);
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function extractSeasonMeta(
  text: string,
  publishedAt?: string
): { season?: string; year?: string; rank?: number; points?: number; juryPoints?: number; telePoints?: number } {
  let season: string | undefined;
  let year: string | undefined;

  const svMatch = text.match(/(?:super\s*star\s*vision|star\s*vision|#?sv|#?star)\s*[:#№|/-]?\s*0?(\d{1,2})(?![\p{L}\p{N}])/iu);
  if (svMatch) {
    season = `SV${svMatch[1].padStart(2, '0')}`;
  } else {
    const romanMatch = text.match(/(?:super\s*star\s*vision|star\s*vision|сезон|season)\s*[:#№|/-]?\s*(VIII|VII|III|IV|VI|IX|II|I|V|X)(?![\p{L}\p{N}])/iu);
    if (romanMatch) {
      const mapped = ROMAN_SEASON_MAP[romanMatch[1].toUpperCase()];
      if (mapped) season = `SV${mapped}`;
    } else {
      const seasonMatch = text.match(/(?:сезон|season|#сезон|#season)\s*[:#№-]?\s*0?(\d{1,2})(?![\p{L}\p{N}])/iu);
      if (seasonMatch) {
        season = `SV${seasonMatch[1].padStart(2, '0')}`;
      } else {
        const ordMatch = text.match(/(?<![\p{L}\p{N}])([1-9])\s*(?:-?й|-?го|st|nd|rd|th)?\s*(?:сезон|season|star\s*vision)(?![\p{L}\p{N}])/iu);
        if (ordMatch) {
          season = `SV${ordMatch[1].padStart(2, '0')}`;
        } else {
          const editionMatch = text.match(/(?:випуск|edition|едішн)\s*[:#№-]?\s*0?(\d{1,2})(?![\p{L}\p{N}])/iu);
          if (editionMatch) {
            season = `SV${editionMatch[1].padStart(2, '0')}`;
          }
        }
      }
    }
  }

  const yearMatch = text.match(/\b(201\d|202\d)\b/);
  if (yearMatch) {
    year = yearMatch[1];
  } else if (publishedAt) {
    const d = new Date(publishedAt);
    const parsedYear = Number.isFinite(d.getTime()) ? d.getFullYear() : NaN;
    if (Number.isFinite(parsedYear) && parsedYear >= 2015 && parsedYear <= 2030) {
      year = String(parsedYear);
    }
  }

  const rankMatch =
    text.match(/(?:місце|place|rank)\s*[:#№-]?\s*(\d{1,2})(?![\p{L}\p{N}])/iu) ||
    text.match(/^#?(\d{1,2})\s*(?:місце|місці|place)(?![\p{L}\p{N}])/imu);
  const rank = rankMatch ? Math.max(1, Math.min(60, Number(rankMatch[1]))) : undefined;

  const pointsMatch = text.match(/(\d{1,4})\s*(?:балів|бали|бал|очок|points|pts)(?![\p{L}\p{N}])/iu);
  const points = pointsMatch ? Math.max(0, Number(pointsMatch[1])) : undefined;

  const juryMatch = text.match(/(?:журі|jury)\s*[:—–-]?\s*(\d{1,4})(?![\p{L}\p{N}])/iu);
  const juryPoints = juryMatch ? Math.max(0, Number(juryMatch[1])) : undefined;

  const teleMatch = text.match(/(?:глядач(?:і|ів)|телеголос(?:ування)?|televote|tele)\s*[:—–-]?\s*(\d{1,4})(?![\p{L}\p{N}])/iu);
  const telePoints = teleMatch ? Math.max(0, Number(teleMatch[1])) : undefined;

  return { season, year, rank, points, juryPoints, telePoints };
}

export function isPastSeasonSong(
  song: Pick<ParsedTelegramSong, 'season' | 'year'>,
  currentContestName: string,
  currentYear: string
): boolean {
  const curSvMatch = currentContestName.match(/(\d{1,2})/);
  const curSvNum = curSvMatch ? Number(curSvMatch[1]) : null;
  const curYr = Number(currentYear) || new Date().getFullYear();

  if (song.season) {
    const m = song.season.match(/(\d{1,2})/);
    if (m && curSvNum !== null) {
      return Number(m[1]) < curSvNum;
    }
  }
  if (song.year) {
    const y = Number(song.year);
    if (Number.isFinite(y) && y > 0 && y < curYr) {
      return true;
    }
  }
  return false;
}

const IGNORED_META_TAGS = new Set([
  'newcountry',
  'new_country',
  'new-country',
  'пісня',
  'song',
  'заявка',
  'entry',
  'учасник',
  'participant',
  'starvision',
  'сезон',
  'season',
  'beyondsound',
  'unitedbylight',
  'winter',
  'christmas',
]);

export function hasNewCountryTag(text: string): boolean {
  return /#new[_\-]?country\b/i.test(text || '');
}

function normalizeTagToken(raw: string): string {
  return raw.replace(/^#/, '').replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function isMetaTag(rawTag: string): boolean {
  const bare = rawTag.replace(/^#/, '').toLowerCase();
  if (!bare) return true;
  if (IGNORED_META_TAGS.has(bare)) return true;
  if (/^(?:sv|star)\d{1,2}$/i.test(bare)) return true;
  if (/^(?:super)?star\s*vision\d{0,2}$/i.test(bare)) return true;
  if (/^(?:сезон|season)\d{1,2}$/i.test(bare)) return true;
  if (/^20[12]\d$/.test(bare)) return true;
  return false;
}

function findCountryFromTag(tagValue: string): CountryLookupEntry | null {
  const cleaned = tagValue.trim();
  if (!cleaned) return null;
  if (/^[A-Za-z]{2,4}$/.test(cleaned)) {
    const byCode = getCountryByCode(cleaned);
    if (byCode) return byCode;
  }
  const lower = normalizeForCountrySearch(cleaned);
  const exact = COUNTRY_LOOKUP.find((c) => {
    const candidates = [c.uk, c.en, ...(c.aliases || [])].map((v) => normalizeForCountrySearch(v));
    return candidates.some(
      (cand) =>
        cand === lower ||
        cand.replace(/['\s-]+/g, '') === lower.replace(/['\s-]+/g, '')
    );
  });
  if (exact) return exact;
  return findCountryMatch(cleaned);
}

function extractHashtagEntry(text: string): {
  country: CountryLookupEntry | null;
  details: string[];
} {
  const rawTags = text.match(/#[\p{L}\p{N}_-]+/gu) || [];
  let country: CountryLookupEntry | null = null;
  const details: string[] = [];

  for (const tag of rawTags) {
    if (isMetaTag(tag)) continue;
    const value = normalizeTagToken(tag);
    if (!value) continue;
    if (!country) {
      const matched = findCountryFromTag(value);
      if (matched) {
        country = matched;
        continue;
      }
    }
    details.push(value);
  }

  return { country, details };
}

function cleanTrackSegment(s: string): string {
  return s
    .replace(/(?:\s+|(?<=[\p{L}]))\d{1,2}\/\s*(?:\d{1,2}|\?)\s*$/u, '')
    .replace(/^[«"'„]+|[»"'“]+$/g, '')
    .trim();
}

/**
 * Lightweight validator for rows inside confirmed multi-line tables (e.g. ALL PARTICIPANTS / Results).
 * Keeps real songs like "Дякую", "Правила", "Привіт", "Новини" while still rejecting URLs, mentions,
 * timestamps, pure punctuation, and obvious service/voting instructions.
 */
function isStructuralNoiseField(raw: string, allowNumeric = false): boolean {
  const s = (raw || '').trim();
  if (!s) return true;
  if (s.length < 1 || s.length > 90) return true;
  if (/https?:\/\/|www\.|t\.me\/|@[a-z0-9_]{3,}/i.test(s)) return true;
  if (allowNumeric) {
    if (/^[^\p{L}\p{N}]+$/u.test(s)) return true;
  } else if (/^[\d\s.,:;!?()[\]{}/\\|_+=*~`'"«»“„—–-]+$/.test(s)) {
    return true;
  }
  if (/^\d{1,2}:\d{2}(?:\s|$)/.test(s)) return true;
  if (
    /(?:голосуван(?:ня)?\s+(?:відкрит|закрит|триває|завершен)|дедлайн|deadline|вільн[іи]\s+країн|зайнят[іи]\s+країн|список\s+країн|реєстраці[яї]|подати\s+заявк|прийом\s+заяв|офіційний\s+плейлист|жеребкуван|порядок\s+виступ)/i.test(
      s
    )
  ) {
    return true;
  }
  return false;
}

function isNoiseFieldValue(raw: string): boolean {
  const s = (raw || '').trim();
  if (isStructuralNoiseField(s)) return true;
  if (s.length < 2) return true;
  if (
    /(?:голосуван|голосуй|проголосуй|опитуван|відкрито|закрито|зайнят[іи]|реєстрац|правил[ао]|плейлист|playlist|spotify|youtube|трансляц|початок\s+ефір|старт\s+шоу|нагаду|дякую|вітаємо|вітаю|всім\s+привіт|^привіт|увага!?$|оголошен|новин[иа]|анонс|тизер|рекап|recap|дискваліфік|підписуй|репост|коментар|обговорен|не\s+забудьте|хто\s+пройде|хто\s+переможе|інтервал|ведуч[іи]|встигн|перелік)/i.test(
      s
    )
  ) {
    return true;
  }
  const wordCount = s.split(/\s+/).filter(Boolean).length;
  if (wordCount > 10 && /[?!]$/.test(s)) return true;
  return false;
}

function isGenericAudioName(raw: string): boolean {
  const s = (raw || '').trim().toLowerCase();
  if (!s) return true;
  return /^(?:audio|voice|recording|track|file|song|music|video|img|photo|recap|intro|outro|jingle|anthem|interval|voting|soundtrack|mix|demo|teaser|promo|test)[\s_\-#]*\d*$/i.test(
    s
  );
}

function isAnnouncementOrNonSongPost(text: string): boolean {
  if (!text) return true;
  if (/загальні\s+результати|підсумки|результати\s+(?:журі|глядачів|фіналу|півфіналу)/i.test(text)) {
    return true;
  }
  if (/жеребкуван|порядков[іи]\s+номер|running\s+order|порядок\s+виступ/i.test(text)) {
    return true;
  }
  if (/(?:отримує|набирає|здобуває)\s+\d{1,4}\s*(?:балів|бали|бал)/i.test(text)) {
    return true;
  }
  if (/\d{1,4}\s*(?:балів|бали|бал)\s*(?:отримує|набирає|здобуває)/i.test(text)) {
    return true;
  }
  if (/(?:фіналіст|другошансник|стає\s+переможцем|вибуває|кваліфіку|дискваліфік)/i.test(text)) {
    return true;
  }
  if (
    /(?:опитуван|голосуван(?:ня)?\s+(?:відкрит|закрит|триває|завершен|розпочал)|відкрито\s+голосуван|закрито\s+голосуван|дедлайн|deadline|вільн[іи]\s+країн|зайнят[іи]\s+країн|список\s+країн|прийом\s+заяв|реєстраці[яї]|подати\s+заявк|правила\s+конкурсу|розклад\s+(?:ефір|шоу|сезон)|нагадуємо|всім\s+привіт|добрий\s+(?:день|вечір|ранок)|рекап\s+усіх|плейлист\s+(?:сезон|конкурс)|офіційний\s+плейлист|хто\s+переможе|хто\s+пройде|з\s+новим\s+роком|з\s+різдвом)/i.test(
      text
    )
  ) {
    return true;
  }
  // Pure link / mention / hashtag-only message with no labeled fields
  const withoutLinks = text
    .replace(/https?:\/\/\S+|www\.\S+|t\.me\/\S+|@[\p{L}\p{N}_]+/gu, '')
    .trim();
  if (!withoutLinks || withoutLinks.length < 4) return true;
  if (/^#?\d{1,2}\s+місце(?![\p{L}\p{N}])/imu.test(text) && !/(?:артист|artist|пісня|song)\s*[:—–-]/i.test(text)) {
    return true;
  }
  return false;
}

function isHeaderSloganLine(cleanedLine: string, country: CountryLookupEntry): boolean {
  const lower = cleanedLine.toLowerCase();
  if (/by\s+(?:super\s*)?star\s*vision/i.test(lower)) return true;
  if (/(?:merry\s+christmas|shining\s+light|dragon\s+feel|welcome\s+to|greetings\s+from)/i.test(lower)) {
    return true;
  }
  if (/^(?:\d{1,2}\|)?[^\n-]{0,40}\b(?:to|of|from)\b\s+[\p{L}\s'-]+[!🔥✨❄️🎁]*$/iu.test(cleanedLine)) {
    if (findCountryMatch(cleanedLine)?.code === country.code && !/\s[-—–]\s/.test(cleanedLine)) {
      return true;
    }
  }
  return false;
}

export function parseSongRecord(input: {
  messageId: number;
  text: string;
  publishedAt: string;
  postUrl?: string;
  audio?: {
    performer?: string;
    title?: string;
    fileName?: string;
    duration?: number;
    proxyUrl?: string;
  };
  fallbackSeason?: string;
  requireNewCountryTag?: boolean;
}): ParsedTelegramSong | null {
  const text = (input.text || '').trim();
  const audio = input.audio;
  const hasTagGate = hasNewCountryTag(text);

  // Live Telegram channel posts only count as new participants when tagged with #newcountry
  if (input.requireNewCountryTag && !hasTagGate) {
    return null;
  }

  // Skip announcement/draw/score-reveal posts when scanning historical channel exports
  if (!hasTagGate && isAnnouncementOrNonSongPost(text)) {
    return null;
  }

  const tagEntry = extractHashtagEntry(text);
  const country = tagEntry.country || findCountryMatch(text);
  const meta = extractSeasonMeta(text, input.publishedAt);
  const season = meta.season || input.fallbackSeason;

  // 1. Labeled fields: Країна / Артист / Пісня
  const countryLabel = text.match(/(?:країна|country)\s*[:—–-]\s*([^\n]+)/i)?.[1]?.trim();
  const artistLabel = text.match(/(?:артист|виконавець|artist|singer)\s*[:—–-]\s*([^\n]+)/i)?.[1]?.trim();
  const songLabel = text.match(/(?:пісня|трек|композиція|song|track|title)\s*[:—–-]\s*([^\n]+)/i)?.[1]?.trim();

  if (artistLabel && songLabel) {
    const cleanArtist = artistLabel.replace(/https?:\/\/\S+/g, '').replace(/#[\p{L}\p{N}_-]+/gu, '').trim();
    const cleanSong = cleanTrackSegment(songLabel.replace(/https?:\/\/\S+/g, '').replace(/#[\p{L}\p{N}_-]+/gu, '').trim());
    if (!isNoiseFieldValue(cleanArtist) && !isNoiseFieldValue(cleanSong)) {
      const resolvedCountry = countryLabel ? findCountryFromTag(countryLabel) : country;
      const finalCountry = resolveCountryEntry({
        code: resolvedCountry?.code || countryLabel?.match(/^[A-Za-z]{2,4}$/)?.[0],
        nameUk: resolvedCountry?.uk || countryLabel,
        nameEn: resolvedCountry?.en || countryLabel,
      });
      return {
        id: `song_${input.messageId}`,
        messageId: input.messageId,
        countryCode: finalCountry.code,
        countryNameUk: finalCountry.uk.slice(0, 60),
        countryNameEn: finalCountry.en.slice(0, 60),
        artist: cleanArtist.slice(0, 80),
        songTitle: cleanSong.slice(0, 100),
        duration: formatDurationSec(audio?.duration),
        season,
        year: meta.year,
        rank: meta.rank,
        points: meta.points,
        juryPoints: meta.juryPoints,
        telePoints: meta.telePoints,
        audioProxyUrl: audio?.proxyUrl,
        postUrl: input.postUrl,
        publishedAt: input.publishedAt,
      };
    }
  }

  // 2. Native Telegram audio file with performer + title (reject junk/generic filenames)
  if (audio && (audio.title || audio.performer || audio.fileName)) {
    let artist = (audio.performer || '').trim();
    let songTitle = (audio.title || '').trim();
    const hasExplicitTags = Boolean(artist && songTitle);
    if ((!artist || !songTitle) && audio.fileName) {
      const base = audio.fileName.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();
      if (!isGenericAudioName(base)) {
        const parts = base.split(/\s*[—–-]\s*/);
        if (parts.length >= 2) {
          artist = artist || parts[0].trim();
          songTitle = songTitle || parts.slice(1).join(' - ').trim();
        } else if (!songTitle && country) {
          songTitle = base;
        }
      }
    }
    const cleanArtist = artist.trim();
    const cleanSong = cleanTrackSegment(songTitle);
    const validArtist = !isGenericAudioName(cleanArtist) && !isNoiseFieldValue(cleanArtist);
    const validSong = !isGenericAudioName(cleanSong) && !isNoiseFieldValue(cleanSong);
    if ((validArtist && validSong) && (country || hasExplicitTags || hasTagGate)) {
      const finalCountry = country
        ? resolveCountryEntry({ code: country.code, nameUk: country.uk, nameEn: country.en })
        : { code: 'XX', uk: 'Учасник', en: 'Entry' };
      return {
        id: `song_${input.messageId}`,
        messageId: input.messageId,
        countryCode: finalCountry.code,
        countryNameUk: finalCountry.uk,
        countryNameEn: finalCountry.en,
        artist: cleanArtist.slice(0, 80),
        songTitle: cleanSong.slice(0, 100),
        duration: formatDurationSec(audio.duration),
        season,
        year: meta.year,
        rank: meta.rank,
        points: meta.points,
        juryPoints: meta.juryPoints,
        telePoints: meta.telePoints,
        audioProxyUrl: audio.proxyUrl,
        postUrl: input.postUrl,
        publishedAt: input.publishedAt,
      };
    }
  }

  // 3. Hashtag-first format when #newcountry is explicitly present with detail tags:
  // e.g. "#newcountry #Україна #Kalush #Stefania"
  if (hasTagGate && (country || tagEntry.details.length > 0) && tagEntry.details.length >= 1) {
    const resolvedCountry = country
      ? resolveCountryEntry({ code: country.code, nameUk: country.uk, nameEn: country.en })
      : { code: 'XX', uk: tagEntry.details[0] || 'Учасник', en: tagEntry.details[0] || 'Entry' };
    const remaining = country ? tagEntry.details : tagEntry.details.slice(1);
    const artistFromTags = remaining[0] || artistLabel || resolvedCountry.uk;
    const songFromTags = remaining.slice(1).join(' ') || songLabel || 'Нова заявка';
    return {
      id: `song_${input.messageId}`,
      messageId: input.messageId,
      countryCode: resolvedCountry.code,
      countryNameUk: resolvedCountry.uk.slice(0, 60),
      countryNameEn: resolvedCountry.en.slice(0, 60),
      artist: artistFromTags.slice(0, 80),
      songTitle: cleanTrackSegment(songFromTags).slice(0, 100),
      duration: formatDurationSec(audio?.duration),
      season,
      year: meta.year,
      rank: meta.rank,
      points: meta.points,
      juryPoints: meta.juryPoints,
      telePoints: meta.telePoints,
      audioProxyUrl: audio?.proxyUrl,
      postUrl: input.postUrl,
      publishedAt: input.publishedAt,
    };
  }

  // 4. Single-line / multi-line pattern with flag emoji or #newcountry:
  // e.g. "🇺🇦 Україна — Artist - Song", "19/🇨🇿 Kler - Тисяча пісень",
  // or "🎁🇰🇬 MERRY CHRISTMAS OF KYRGYZSTAN By StarVision 09\nANKA - Повний Jingle Bells 7/?"
  const hasSongSignal =
    hasTagGate || Boolean(flagEmojiToCode(text)) || /#(?:пісня|song|заявка|entry)(?![\p{L}\p{N}_-])/iu.test(text);
  if (hasSongSignal && country) {
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    for (const line of lines.slice(0, 8)) {
      const cleaned = stripFlags(line)
        .replace(/#[\p{L}\p{N}_-]+/gu, '')
        .replace(/^\d{1,2}\s*[.):/|]\s*/, '')
        .trim();
      if (!cleaned) continue;
      if (/^(?:активно\s+підтримуємо|результати|голосування|дедлайн|початок|фінал)/i.test(cleaned)) {
        continue;
      }
      if (isHeaderSloganLine(cleaned, country)) continue;

      const parts = cleaned.split(/\s*[—–-]\s*/).map((p) => p.trim()).filter(Boolean);
      const isBadSongLinePart = (val: string) =>
        isNoiseFieldValue(val) ||
        /(?:балів|бали|бал|очок|points|pts|місце|place|ефір|півфінал|фінал)/i.test(val) ||
        /^\d+$/.test(val);

      if (parts.length >= 3) {
        const artistPart = parts[1];
        const songPart = cleanTrackSegment(parts.slice(2).join(' - '));
        if (isBadSongLinePart(artistPart) || isBadSongLinePart(songPart)) continue;
        return {
          id: `song_${input.messageId}`,
          messageId: input.messageId,
          countryCode: country.code,
          countryNameUk: country.uk,
          countryNameEn: country.en,
          artist: artistPart.slice(0, 80),
          songTitle: songPart.slice(0, 100),
          duration: formatDurationSec(audio?.duration),
          season,
          year: meta.year,
          rank: meta.rank,
          points: meta.points,
          juryPoints: meta.juryPoints,
          telePoints: meta.telePoints,
          audioProxyUrl: audio?.proxyUrl,
          postUrl: input.postUrl,
          publishedAt: input.publishedAt,
        };
      }
      if (parts.length === 2 && !findCountryMatch(parts[0]) && !/^(?:star\s*vision|super\s*star)/i.test(parts[0])) {
        const artistPart = parts[0];
        const songPart = cleanTrackSegment(parts[1]);
        if (isBadSongLinePart(artistPart) || isBadSongLinePart(songPart)) continue;
        return {
          id: `song_${input.messageId}`,
          messageId: input.messageId,
          countryCode: country.code,
          countryNameUk: country.uk,
          countryNameEn: country.en,
          artist: artistPart.slice(0, 80),
          songTitle: songPart.slice(0, 100),
          duration: formatDurationSec(audio?.duration),
          season,
          year: meta.year,
          rank: meta.rank,
          points: meta.points,
          juryPoints: meta.juryPoints,
          telePoints: meta.telePoints,
          audioProxyUrl: audio?.proxyUrl,
          postUrl: input.postUrl,
          publishedAt: input.publishedAt,
        };
      }
    }
  }

  // 5. Minimal #newcountry + country tag fallback
  if (hasTagGate && country) {
    return {
      id: `song_${input.messageId}`,
      messageId: input.messageId,
      countryCode: country.code,
      countryNameUk: country.uk.slice(0, 60),
      countryNameEn: country.en.slice(0, 60),
      artist: (artistLabel || country.uk).slice(0, 80),
      songTitle: cleanTrackSegment(songLabel || 'Нова заявка').slice(0, 100),
      duration: formatDurationSec(audio?.duration),
      season,
      year: meta.year,
      rank: meta.rank,
      points: meta.points,
      juryPoints: meta.juryPoints,
      telePoints: meta.telePoints,
      audioProxyUrl: audio?.proxyUrl,
      postUrl: input.postUrl,
      publishedAt: input.publishedAt,
    };
  }

  return null;
}

interface TelegramExportTextPiece {
  type?: string;
  text?: string;
}

interface TelegramExportMessage {
  id?: number;
  type?: string;
  date?: string;
  text?: string | Array<string | TelegramExportTextPiece>;
  text_entities?: Array<string | TelegramExportTextPiece>;
  media_type?: string;
  mime_type?: string;
  file?: string;
  file_name?: string;
  title?: string;
  performer?: string;
  duration_seconds?: number;
  poll?: unknown;
}

function flattenExportText(raw: TelegramExportMessage['text']): string {
  if (!raw) return '';
  if (typeof raw === 'string') return raw;
  if (!Array.isArray(raw)) return '';
  return raw
    .map((part) => (typeof part === 'string' ? part : part?.text || ''))
    .join('');
}

const SECTION_HEADER_START_RE =
  /(?=(?:all\s+participants|(?<!all\s)(?<![a-z])participants|усі\s+учасники|всі\s+учасники|список\s+учасників|(?:^|\n)\s*results(?:\s+of)?(?=\s|$|[:—–-])|загальн[іа]\s+результат|результати\s+(?:фіналу|півфіналу|гранд[\s-]*фіналу|сезону|журі|глядачів|star\s*vision)|фінальн[іа]\s+результат|підсумки\s+(?:фіналу|сезону|star\s*vision)|(?:^|\n)\s*(?:результати|підсумки)(?=\s*(?:$|[:—–-]|\n|star\s*vision|sv|фінал|півфінал|гранд|сезон|журі|глядач))))/giu;

const STANDALONE_SEASON_HEADER_LINE_RE =
  /^(?:🏆|🎶|🎤|⭐|✨|🎃|🎄|#)*\s*(?:super\s*star\s*vision|star\s*vision|sv)\s*[:#№|/_\s-]*0?\d{1,2}(?:\s+[\p{L}\d"'-]{1,20}){0,3}\s*$/iu;

const HEADER_INTRO_LINE_RE =
  /(?:all\s+participants|participants|усі\s+учасники|всі\s+учасники|список\s+учасників|results|результат|підсумки|фінал|півфінал|гранд)/i;

/**
 * Restores line breaks when Telegram exports/pastes collapse multiple entries or sections
 * onto one line (e.g. "041.🇧🇬 ... 2.🇺🇦 ...Results STARVISION 04🥇Чехія — 306 балів"),
 * and splits multi-season messages into independent section chunks.
 */
function normalizeInlineEntriesAndSplitSections(rawText: string): string[] {
  let t = (rawText || '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00A0/g, ' ')
    .replace(/[\u200B\u200C\u200E\u200F\u2060]/g, '');

  if (!t.trim()) return [];

  // Put a newline before section headers glued to previous line (e.g. "...buResults STARVISION 04", "...балиРезультати:")
  t = t.replace(
    /([^\n])\s*(?=(?:all\s+participants|(?<!all\s)participants\s+(?:star\s*vision|sv)|усі\s+учасники|всі\s+учасники|список\s+учасників|results\s*(?:[:—–-]|star\s*vision|sv|of\s+star\s*vision|final)|загальн[іа]\s+результат|результати\s*(?:[:—–-]|фіналу|півфіналу|гранд[\s-]*фіналу|star\s*vision)|підсумки\s*(?:[:—–-]|фіналу|star\s*vision)))/giu,
    '$1\n'
  );

  // Separate glued season number + first entry (e.g. "STARVISION 041.🇧🇬" -> "STARVISION 04\n1.🇧🇬")
  t = t.replace(
    /((?:super\s*star\s*vision|star\s*vision|sv)\s*(?:0\d|1\d|\d{1,2}?))(\d{1,2}\s*[.)/:|-]?\s*(?:[\u{1F1E6}-\u{1F1FF}]{2}|\u{1F3F4}))/giu,
    '$1\n$2'
  );

  // Separate glued medal entries (e.g. "...306 балів🥈Болгарія")
  t = t.replace(/([^\n])\s*(?=[🥇🥈🥉])/gu, '$1\n');

  // Separate glued numbered flag entries (e.g. "...сумна3.🇬🇧 Miley", "...224 бали 2🇸🇲-201 бали")
  t = t.replace(
    /([^\n\s\d#])\s*(\d{1,2}\s*[.)/:|-]?\s*(?:[\u{1F1E6}-\u{1F1FF}]{2}|\u{1F3F4}))/gu,
    '$1\n$2'
  );
  // Separate flag entries preceded by a score number without "балів" (e.g. "1🇺🇦-200 2🇬🇧-150")
  t = t.replace(
    /(\d{1,4})\s+(\d{1,2}\s*[.)/:|-]?\s*(?:[\u{1F1E6}-\u{1F1FF}]{2}|\u{1F3F4}))/gu,
    '$1\n$2'
  );
  t = t.replace(
    /(балів|бали|бал|очок|points|pts)\s+(\d{1,2}\s*[.)/:|-]?\s*(?:[\u{1F1E6}-\u{1F1FF}]{2}|\u{1F3F4}))/giu,
    '$1\n$2'
  );
  t = t.replace(
    /(балів|бали|бал|очок|points|pts)\s*(\d{1,2}\s*[/|.]\s*[\p{L}])/giu,
    '$1\n$2'
  );
  // Also handle keycap digits glued inline (e.g. "205 балів2️⃣ Португалія")
  t = t.replace(/([^\n])\s*(?=[0-9]\uFE0F?\u20E3)/gu, '$1\n');

  // Split into separate chunks at each section header so multi-season messages never collide
  const headerChunks = t
    .split(SECTION_HEADER_START_RE)
    .map((c) => c.trim())
    .filter(Boolean);

  // Additionally split whenever a standalone "STARVISION XX" header starts a new season block
  const finalChunks: string[] = [];
  for (const chunk of headerChunks) {
    const lines = chunk.split('\n');
    let current: string[] = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      const prevNonEmpty = [...current].reverse().find((l) => l.trim().length > 0) || '';
      const startsNewSeason =
        line.length > 0 &&
        current.length > 0 &&
        STANDALONE_SEASON_HEADER_LINE_RE.test(line) &&
        !HEADER_INTRO_LINE_RE.test(prevNonEmpty) &&
        !flagEmojiToCode(line);
      if (startsNewSeason) {
        const block = current.join('\n').trim();
        if (block) finalChunks.push(block);
        current = [lines[i]];
      } else {
        current.push(lines[i]);
      }
    }
    const tail = current.join('\n').trim();
    if (tail) finalChunks.push(tail);
  }

  return finalChunks.length > 0 ? finalChunks : [t.trim()];
}

export interface TelegramExportParseResult {
  channelName: string;
  totalMessages: number;
  skippedMessages: number;
  skippedBreakdown: {
    service: number;
    polls: number;
    noise: number;
    unmatched: number;
  };
  songs: ParsedTelegramSong[];
  seasonGroups: Array<{
    key: string;
    label: string;
    year: string;
    songs: ParsedTelegramSong[];
  }>;
}

type TableResultKind = 'final' | 'semi' | 'jury' | 'tele' | 'unknown';

interface ParsedTableSong extends ParsedTelegramSong {
  tableKind?: TableResultKind;
  plainBlackFlag?: boolean;
}

function detectTableKind(headerText: string): TableResultKind {
  const h = headerText.toLowerCase();
  const hasJury = /(?<![\p{L}\p{N}])(?:журі|jury)(?![\p{L}\p{N}])/iu.test(h);
  const hasTele = /телеголосування|(?<![\p{L}\p{N}])(?:televot(?:e|ing)|глядач(?:і|ів)|телебачення)(?![\p{L}\p{N}])/iu.test(h);
  const isExplicitTotal = /загальн[іа]\s+результат|підсумк|сумарн|разом|combined|total\s+results?/i.test(h);
  const hasCombined = isExplicitTotal || /гранд[\s-]*фінал|grand\s+final|фінальн[іа]\s+результат|результати\s+фіналу/i.test(h);
  const hasSemi = /півфінал|semi[\s-]*final|\bsf\s*[12]\b/i.test(h);

  // Dedicated Jury-only or Televote-only tables take precedence over "фіналу" unless explicitly marked as combined/total
  if (hasJury && !hasTele && !isExplicitTotal) return 'jury';
  if (hasTele && !hasJury && !isExplicitTotal) return 'tele';
  if (hasCombined) return 'final';
  if (hasSemi) return 'semi';
  if (/фінал|результат|results?\b/i.test(h)) return 'final';
  return 'unknown';
}

/**
 * Extracts accurate jury/tele/total points from a line such as:
 * "🥇Чехія — 306 балів"
 * "4/Англія — 182 бали (журі: 90, глядачі: 92)"
 * "1. 🇺🇦 Україна — Kalush - Stefania — 120 + 140 = 260"
 * "2. Франція — 215 (105/110)"
 */
function isScoreOnlyTail(body: string, country?: { code: string; uk: string; en: string }): string | null {
  const stripped = stripFlags(body)
    .replace(/\([^)]*\)/g, ' ')
    .replace(/#\S+/g, ' ')
    .trim();
  if (!country) return null;
  // Remove leading/inline exact country name so only separator + number remains
  const escUk = country.uk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const escEn = country.en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const withoutCountry = stripped
    .replace(new RegExp(`^\\s*(?:${escUk}|${escEn}|англи[яї]|англі[яї]|велика\\s+британі[яї]|британі[яї]|сша|пд\\.?\\s*коре[яї]|південна\\s+коре[яї]|півн\\.?\\s*македоні[яї]|північна\\s+македоні[яї])\\b`, 'iu'), '')
    .trim();
  const m = withoutCountry.match(/^(?:[—–|:-]\s*)?(\d{1,4})\s*$/);
  if (m) return m[1];
  // Fallback: if body had a flag and country lookup used an alias not listed above (e.g. "1. 🇦🇪 ОАЕ - 120" or "1🇺🇦-200")
  if (flagEmojiToCode(body)) {
    const afterFlag = stripFlags(body).trim();
    const aliasOnly = afterFlag.match(/^[\p{L}\s.’'()-]{0,28}[—–|:-]\s*(\d{1,4})\s*$/u);
    if (aliasOnly && !/\s-\s/.test(afterFlag.slice(0, afterFlag.lastIndexOf(aliasOnly[1])))) {
      return aliasOnly[1];
    }
    const bareFlagNum = afterFlag.match(/^(\d{1,4})\s*$/);
    if (bareFlagNum) return bareFlagNum[1];
  }
  return null;
}

function extractLinePoints(
  body: string,
  options?: { country?: { code: string; uk: string; en: string }; allowLoosePoints?: boolean; disableTrailingPoints?: boolean }
): {
  points?: number;
  juryPoints?: number;
  telePoints?: number;
  usedTrailingLoose?: boolean;
} {
  let juryPoints: number | undefined;
  let telePoints: number | undefined;
  let points: number | undefined;
  let usedTrailingLoose = false;

  // 1. Explicit jury / televote numbers inside parens or text
  const juryM = body.match(/(?:журі|jury|ж\.?)\s*[:—–=-]?\s*(\d{1,4})(?![\p{L}\p{N}])/iu);
  if (juryM) juryPoints = Number(juryM[1]);
  const teleM = body.match(/(?:глядач(?:і|ів)|теле(?:голос(?:ування)?)?|televote|tele|г\.?)\s*[:—–=-]?\s*(\d{1,4})(?![\p{L}\p{N}])/iu);
  if (teleM) telePoints = Number(teleM[1]);

  // 2. Explicit sum equation: "120 + 140 = 260"
  const eqM = body.match(/(\d{1,4})\s*\+\s*(\d{1,4})\s*=\s*(\d{1,4})/);
  if (eqM) {
    if (juryPoints === undefined) juryPoints = Number(eqM[1]);
    if (telePoints === undefined) telePoints = Number(eqM[2]);
    points = Number(eqM[3]);
  }

  // 3. Explicit "(105 + 110)" or "(105/110)" breakdown inside parens
  if (juryPoints === undefined && telePoints === undefined) {
    const pairParens = body.match(/\(\s*(\d{1,4})\s*[+/|]\s*(\d{1,4})\s*\)/);
    if (pairParens) {
      juryPoints = Number(pairParens[1]);
      telePoints = Number(pairParens[2]);
    }
  }

  // Strip parenthetical breakdowns & labeled jury/tele chunks before finding total points
  const outsideParens = body
    .replace(/\([^)]*\)/g, ' ')
    .replace(/(?:журі|jury|глядач(?:і|ів)|теле(?:голос(?:ування)?)?|televote|tele)\s*[:—–=-]?\s*\d{1,4}\s*(?:балів|бали|бал|б\.|points|pts)?/gi, ' ');

  if (points === undefined) {
    const ptsM = outsideParens.match(/(\d{1,4})\s*(?:балів|бали|бал|б\.|очок|points|pts|p\.)(?:\s|$|[.,;!])/i);
    if (ptsM) {
      const val = Number(ptsM[1]);
      if (val >= 0 && val <= 1500) points = val;
    } else if (!options?.disableTrailingPoints) {
      const trailingNum = outsideParens.match(/(?:[—–|:]|\s-\s)\s*(\d{1,4})\s*$/);
      if (trailingNum) {
        const val = Number(trailingNum[1]);
        // Avoid mistaking a season year (2015–2035) at the end of a line for points
        if (val >= 0 && val <= 1500 && !(val >= 2015 && val <= 2035)) {
          points = val;
        }
      }
    }
  }

  // 4. Compact score-only formats without "балів" (e.g. "1🇺🇦-200", "2🇬🇧-150", "1. Україна 200")
  if (points === undefined && !options?.disableTrailingPoints) {
    const tailNum = isScoreOnlyTail(outsideParens, options?.country);
    if (tailNum !== null) {
      const val = Number(tailNum);
      if (val >= 0 && val <= 1500 && !(val >= 2015 && val <= 2035)) {
        points = val;
        usedTrailingLoose = true;
      }
    } else if (options?.allowLoosePoints) {
      const looseM = outsideParens.match(/(?:[—–|:-]|\s)(\d{1,4})\s*$/);
      if (looseM) {
        const val = Number(looseM[1]);
        if (val >= 0 && val <= 1500 && !(val >= 2015 && val <= 2035)) {
          points = val;
          usedTrailingLoose = true;
        }
      }
    }
  }

  if (points === undefined && juryPoints !== undefined && telePoints !== undefined) {
    points = juryPoints + telePoints;
  }

  return { points, juryPoints, telePoints, usedTrailingLoose };
}

/**
 * Parses multi-line results posts like:
 * 🥇Чехія — 306 балів
 * 4/Англія — 182 бали
 * 1. 🇺🇦 Україна — Artist - Song — 245 балів (журі: 120, глядачі: 125)
 * Rejects draw lists ("ЖЕРЕБКУВАННЯ", "ПОРЯДКОВІ НОМЕРИ") without points.
 */
function parseResultsTableLines(input: {
  messageId: number;
  text: string;
  publishedAt: string;
  fallbackSeason?: string;
}): ParsedTableSong[] {
  const lines = input.text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 3) return [];

  const firstEntryIdx = lines.findIndex(
    (l) =>
      /^(?:🥇|🥈|🥉|🏆|#)?\s*\d{1,2}(?:\s*[.):/|-]|\s*(?:[\u{1F1E6}-\u{1F1FF}]{2}|\u{1F3F4}))/u.test(l) ||
      /^[🥇🥈🥉]/u.test(l) ||
      (Boolean(flagEmojiToCode(l)) && /[-—–:|\d]/.test(l))
  );
  const headerSlice = (
    firstEntryIdx > 0
      ? lines.slice(0, firstEntryIdx)
      : firstEntryIdx === 0
        ? []
        : lines.slice(0, 3)
  ).join(' ');
  const isDrawList = /жеребкуван|порядков[іи]\s+номер|running\s+order|\bdraw\b|порядок\s+виступ/i.test(headerSlice);
  const hasAnyPointsWord = /\d{1,4}\s*(?:балів|бали|бал|б\.|очок|points|pts|p\.)/i.test(input.text);
  if (isDrawList && !hasAnyPointsWord) {
    return [];
  }

  const isParticipantsList =
    /(?:all\s+participants|participants|усі\s+учасники|всі\s+учасники|список\s+учасників|учасники\s+(?:сезон|фіналу|конкурсу|star\s*vision)|line[\s-]*up|entries)/i.test(
      headerSlice
    ) && !hasAnyPointsWord;
  const tableKind = isParticipantsList ? 'unknown' : detectTableKind(headerSlice);

  const headerMeta = extractSeasonMeta(input.text, input.publishedAt);
  const season = headerMeta.season || input.fallbackSeason;
  const results: ParsedTableSong[] = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    // Handle keycap emojis 1️⃣, medals 🥇🥈🥉, "1 місце:", "1. ", "4/", "4|🇺🇦", or "1 🇺🇦"
    const normalizedEmojiDigits = rawLine.replace(/([0-9])\uFE0F?\u20E3/gu, '$1. ');
    const rankPrefix =
      normalizedEmojiDigits.match(/^(?:🥇|🥈|🥉|🏆|#)?\s*(\d{1,2})\s*(?:місце|місці|place)\s*[—–:|-]\s*(.+)/iu) ||
      normalizedEmojiDigits.match(/^(?:🥇|🥈|🥉|🏆|#)?\s*(\d{1,2})(?:\s*[.):/|-]\s*|\s*(?=[\u{1F1E6}-\u{1F1FF}]|\u{1F3F4}))(.+)/u);

    let rank = rankPrefix ? Number(rankPrefix[1]) : undefined;
    if (rank === undefined) {
      if (normalizedEmojiDigits.startsWith('🥇')) rank = 1;
      else if (normalizedEmojiDigits.startsWith('🥈')) rank = 2;
      else if (normalizedEmojiDigits.startsWith('🥉')) rank = 3;
    }
    const body = rankPrefix
      ? rankPrefix[2].trim()
      : normalizedEmojiDigits.replace(/^[🥇🥈🥉🏆•·\s]+/u, '').trim();

    // Ignore non-country summary header lines
    if (/^(?:star\s*vision|super\s*star|сезон|підсумки|результати|results\b|all\s+participants|participants|голосування)/i.test(stripFlags(body))) {
      continue;
    }

    const isPlainBlackFlag =
      !flagEmojiToCode(body) && /\u{1F3F4}(?![\u{E0061}-\u{E007A}])/u.test(body);
    const country =
      findCountryMatch(body) ||
      (isPlainBlackFlag ? { code: 'XX', uk: 'Учасник', en: 'Entry' } : null);
    if (!country) continue;
    if (rank === undefined && !flagEmojiToCode(body) && !isPlainBlackFlag) continue;

    const allowLoosePoints =
      !isParticipantsList &&
      (tableKind === 'final' || tableKind === 'semi' || tableKind === 'jury' || tableKind === 'tele') &&
      !/\s[-‐‑−]\s/.test(stripFlags(body).replace(/\s[-‐‑−]\s\d{1,4}\s*$/, ''));
    const isStrictCountryScoreRow = (() => {
      if (!country || isPlainBlackFlag) return false;
      const bare = stripFlags(body).replace(/#\S+/g, '').trim();
      const leftOfScore = bare.match(/^([\p{L}\s.’'()-]{0,40}?)(?:[—–|:-]|\s)\s*\d{1,4}\s*$/u);
      if (!leftOfScore) return false;
      const prefix = leftOfScore[1].trim();
      if (!prefix) return Boolean(flagEmojiToCode(body));
      const matched = findCountryMatch(prefix);
      return Boolean(
        matched &&
          matched.code === country.code &&
          prefix.length <= Math.max(matched.uk.length, matched.en.length) + 8
      );
    })();
    const extracted = isPlainBlackFlag
      ? { points: undefined, juryPoints: undefined, telePoints: undefined, usedTrailingLoose: false }
      : extractLinePoints(body, {
          country,
          allowLoosePoints,
          disableTrailingPoints:
            isParticipantsList || (tableKind === 'unknown' && !hasAnyPointsWord && !isStrictCountryScoreRow),
        });
    let juryPoints = extracted.juryPoints;
    let telePoints = extracted.telePoints;
    let points = extracted.points;

    if (tableKind === 'jury' && juryPoints === undefined && points !== undefined) {
      juryPoints = points;
      points = undefined;
    } else if (tableKind === 'tele' && telePoints === undefined && points !== undefined) {
      telePoints = points;
      points = undefined;
    }

    let cleaned = stripFlags(body)
      .replace(/[\u2010\u2011\u2012\u2212\u2043]/g, '-')
      .replace(/\([^)]*\)/g, '')
      .replace(/(?:журі|jury|глядач(?:і|ів)|теле(?:голос(?:ування)?)?|televote|tele)\s*[:—–=-]?\s*\d{1,4}\s*(?:балів|бали|бал|б\.|points|pts)?/gi, '')
      .replace(/\d{1,4}\s*\+\s*\d{1,4}\s*=\s*\d{1,4}/g, '')
      .replace(/(\d{1,4})\s*(?:балів|бали|бал|б\.|очок|points|pts|p\.)(?![\p{L}\p{N}])/giu, '')
      .replace(/#\S+/g, '')
      .replace(/^[\s—–:-]+|[\s—–:-]+$/g, '')
      .trim();

    // Only strip a trailing bare number when it was actually parsed as points
    // (otherwise numeric song titles like "Artist - 123" or "Arctic Monkeys - 505" get wiped!)
    if (points !== undefined || juryPoints !== undefined || telePoints !== undefined) {
      cleaned = cleaned
        .replace(/(?:[—–|:]|\s-\s)\s*\d{1,4}\s*$/, '')
        .replace(/^[\s—–:-]+|[\s—–:-]+$/g, '')
        .trim();
    }

    if (extracted.usedTrailingLoose && points !== undefined) {
      cleaned = cleaned
        .replace(new RegExp(`(?:[—–|:-]|\\s+)?${points}\\s*$`), '')
        .replace(/^[\s—–:-]+|[\s—–:-]+$/g, '')
        .trim();
    }

    const parts = cleaned
      .split(/\s*[—–|]\s*|\s+-\s+/)
      .map((p) => p.trim())
      .filter(Boolean);

    let artist = '';
    let songTitle = '';
    const nonCountryParts = parts.filter((p, idx) => {
      if (isPlainBlackFlag) return true;
      // Never delete the second half of a 2-part "Artist - Song" row even if the song equals the country name
      if (parts.length === 2 && idx === 1) return true;
      const m = findCountryMatch(p);
      return !(m && m.code === country.code && p.length <= Math.max(m.uk.length, m.en.length) + 8);
    });

    if (nonCountryParts.length >= 2) {
      artist = nonCountryParts[0];
      songTitle = cleanTrackSegment(nonCountryParts.slice(1).join(' - '));
    } else if (nonCountryParts.length === 1) {
      const single = nonCountryParts[0];
      const splitInner = single.split(/\s*-\s*/).map((p) => p.trim()).filter(Boolean);
      const quotedMatch = single.match(/^(.+?)\s+[«"“„]([^»"”]+)[»"”]\s*$/);
      const colonMatch = single.match(/^(.+?)\s*:\s+(.+)$/);
      const slashMatch = single.match(/^(.+?)\s+\/\s+(.+)$/);

      if (splitInner.length >= 2) {
        artist = splitInner[0];
        songTitle = cleanTrackSegment(splitInner.slice(1).join(' - '));
      } else if (quotedMatch) {
        artist = quotedMatch[1].trim();
        songTitle = cleanTrackSegment(quotedMatch[2]);
      } else if (colonMatch) {
        artist = colonMatch[1].trim();
        songTitle = cleanTrackSegment(colonMatch[2]);
      } else if (slashMatch) {
        artist = slashMatch[1].trim();
        songTitle = cleanTrackSegment(slashMatch[2]);
      } else {
        artist = single;
        songTitle = 'Заявка сезону';
      }
    } else if (points !== undefined || juryPoints !== undefined || telePoints !== undefined || rank !== undefined) {
      // Score-only row like "🥇Чехія — 306 балів" or "4/Англія — 182 бали"
      artist = '—';
      songTitle = 'Участь сезону';
    } else {
      continue;
    }

    // Never emit a plain black flag row unless we got a real artist and song title
    if (isPlainBlackFlag && (artist === '—' || isPlaceholderSongTitle(songTitle))) {
      continue;
    }

    results.push({
      id: `song_${input.messageId}_r${i}`,
      messageId: input.messageId,
      countryCode: country.code,
      countryNameUk: country.uk,
      countryNameEn: country.en,
      artist: (artist || '—').slice(0, 80),
      songTitle: (songTitle || 'Участь сезону').slice(0, 100),
      duration: '03:00',
      season,
      year: headerMeta.year,
      rank: rank && rank >= 1 && rank <= 60 ? rank : undefined,
      points,
      juryPoints,
      telePoints,
      publishedAt: input.publishedAt,
      tableKind,
      plainBlackFlag: isPlainBlackFlag || undefined,
    });
  }

  if (results.length < 3) return [];
  const rowsWithScore = results.filter(
    (r) => r.points !== undefined || r.juryPoints !== undefined || r.telePoints !== undefined
  ).length;
  const rowsWithRealArtistSong = results.filter(
    (r) =>
      r.artist !== '—' &&
      !isPlaceholderSongTitle(r.songTitle) &&
      !isStructuralNoiseField(r.artist) &&
      !isStructuralNoiseField(r.songTitle, true)
  ).length;
  const hasExplicitFinalHeader = /загальн[іа]\s+результат|підсумк|фінальн[іа]\s+таблиц|результати\s+(?:фіналу|півфіналу|гранд[\s-]*фіналу)|grand\s+final\s+results/i.test(
    headerSlice
  );
  const looksLikeNonResultsList = /(?:опитуван|зайнят|вільн[іи]\s+країн|список\s+країн|реєстрац|дедлайн|голосуй|правил|розклад|анонс|нагаду|плейлист|хто\s+з\s+нами|встигн)/i.test(
    headerSlice
  );
  if (looksLikeNonResultsList && rowsWithScore < 2) {
    return [];
  }
  if (rowsWithScore < 2 && !( (isParticipantsList || hasExplicitFinalHeader) && rowsWithRealArtistSong >= 3)) {
    // Fallback: allow clean multi-row "flag + artist - song" participant lists even without a header
    const rawFlagLines = lines.filter((l) => Boolean(flagEmojiToCode(l))).length;
    if (!(rowsWithRealArtistSong >= 3 && rawFlagLines >= 3)) {
      return [];
    }
  }
  const cleanRows = results.filter(
    (r) =>
      r.points !== undefined ||
      r.juryPoints !== undefined ||
      r.telePoints !== undefined ||
      (r.artist !== '—' &&
        !isPlaceholderSongTitle(r.songTitle) &&
        !isStructuralNoiseField(r.artist) &&
        !isStructuralNoiseField(r.songTitle, true))
  );
  // In participant lists without scores, numbers 1..20 are running order, NOT final placement rank
  if (rowsWithScore === 0) {
    return cleanRows.map((r) => ({ ...r, rank: undefined, tableKind: 'unknown' as TableResultKind }));
  }
  if (isParticipantsList) {
    return cleanRows.map((r) => {
      const hasScore = r.points !== undefined || r.juryPoints !== undefined || r.telePoints !== undefined;
      return hasScore ? r : { ...r, rank: undefined, tableKind: 'unknown' as TableResultKind };
    });
  }
  return cleanRows;
}

/**
 * Parses a single-country final score/placement reveal message like:
 * "🥇 1 місце | 🇨🇿 Чехія отримує 306 балів (журі: 150, глядачі: 156)"
 * Rejects single-voter point awards ("12 балів від Польщі").
 */
function parseSingleScoreReveal(input: {
  messageId: number;
  text: string;
  publishedAt: string;
  fallbackSeason?: string;
}): ParsedTableSong | null {
  const text = input.text.trim();
  if (!text || text.split('\n').length > 6) return null;
  if (/(?:від\s+мене|мій\s+голос|мої\s+бали|я\s+дав|я\s+віддаю|ставлю|голосую\s+за|віддаю)/i.test(text)) {
    return null;
  }
  if (/від\s+(?:журі\s+)?[\p{L}]/iu.test(text) && !/(?:загалом|у\s+сумі|місце|глядач)/i.test(text)) {
    return null;
  }
  if (!/(?:місце|отримує|набирає|здобуває|у\s+сумі|загалом|фінішує)/i.test(text)) {
    return null;
  }
  const country = findCountryMatch(text);
  if (!country) return null;

  const meta = extractSeasonMeta(text, input.publishedAt);
  const extracted = extractLinePoints(text);
  const juryPoints = extracted.juryPoints ?? meta.juryPoints;
  const telePoints = extracted.telePoints ?? meta.telePoints;
  const points = extracted.points ?? meta.points;
  const rank = meta.rank;
  if (points === undefined && juryPoints === undefined && telePoints === undefined) return null;
  if (points !== undefined && (points > 1500 || (points >= 2015 && points <= 2035))) return null;

  return {
    id: `song_${input.messageId}_score`,
    messageId: input.messageId,
    countryCode: country.code,
    countryNameUk: country.uk,
    countryNameEn: country.en,
    artist: '—',
    songTitle: 'Участь сезону',
    duration: '03:00',
    season: meta.season || input.fallbackSeason,
    year: meta.year,
    rank,
    points,
    juryPoints,
    telePoints,
    publishedAt: input.publishedAt,
    tableKind: /півфінал|semi/i.test(text) ? 'semi' : 'final',
  };
}

function seasonNumber(season?: string): number {
  if (!season) return 0;
  const m = season.match(/(\d{1,2})/);
  return m ? Number(m[1]) : 0;
}

function isPlaceholderSongTitle(title: string): boolean {
  const low = title.trim().toLowerCase();
  return !low || low === 'пісня' || low === 'заявка сезону' || low === 'участь сезону' || low === 'нова заявка';
}

/**
 * Parses a Telegram Desktop chat export (result.json) completely in-memory.
 * Tracks the latest announced season chronologically, parses full results tables
 * (even score-only lines like "🥇Чехія — 306 балів" and "4/Англія — 182 бали"),
 * combines separate Jury + Televote tables accurately, prioritizes Grand Final results
 * over semi-final splits, and repairs all country names & codes.
 */
export function parseTelegramDesktopExport(jsonText: string): TelegramExportParseResult {
  const parsed = JSON.parse(jsonText) as {
    name?: string;
    messages?: TelegramExportMessage[];
  };
  if (!parsed || !Array.isArray(parsed.messages)) {
    throw new Error('Файл не схожий на експорт Telegram Desktop (відсутній масив messages).');
  }

  const songs: ParsedTableSong[] = [];
  const songIndex = new Map<string, number>();
  let rollingSeason: string | undefined;

  const mergePoints = (prev: ParsedTableSong, next: ParsedTableSong): Partial<ParsedTableSong> => {
    // Never overwrite confirmed Grand Final rank/points with later-posted Semi-final breakdown
    if (prev.tableKind === 'final' && next.tableKind === 'semi') {
      return {
        tableKind: 'final',
        rank: prev.rank,
        points: prev.points,
        juryPoints: prev.juryPoints ?? next.juryPoints,
        telePoints: prev.telePoints ?? next.telePoints,
      };
    }

    const nextJury = next.juryPoints ?? prev.juryPoints;
    const nextTele = next.telePoints ?? prev.telePoints;
    let nextPoints = next.points ?? prev.points;

    if (next.tableKind === 'final' && next.points !== undefined) {
      nextPoints = next.points;
    } else if (
      (next.tableKind === 'jury' || next.tableKind === 'tele' || next.points === undefined) &&
      nextJury !== undefined &&
      nextTele !== undefined
    ) {
      nextPoints = nextJury + nextTele;
    } else if (nextPoints === undefined) {
      if (nextJury !== undefined) nextPoints = nextJury;
      else if (nextTele !== undefined) nextPoints = nextTele;
    }

    // Prefer final rank; avoid overwriting final rank with jury/tele sub-rank if final already exists
    let nextRank = next.rank ?? prev.rank;
    if (prev.tableKind === 'final' && (next.tableKind === 'jury' || next.tableKind === 'tele')) {
      nextRank = prev.rank ?? next.rank;
    }

    const nextKind: TableResultKind | undefined =
      next.tableKind === 'final' || prev.tableKind === 'final'
        ? 'final'
        : next.tableKind || prev.tableKind;

    return {
      rank: nextRank,
      points: nextPoints,
      juryPoints: nextJury,
      telePoints: nextTele,
      tableKind: nextKind,
    };
  };

  const upsertSong = (rawSong: ParsedTableSong) => {
    const resolved = resolveCountryEntry({
      code: rawSong.countryCode,
      nameUk: rawSong.countryNameUk,
      nameEn: rawSong.countryNameEn,
    });
    const song: ParsedTableSong = {
      ...rawSong,
      countryCode: resolved.code,
      countryNameUk: resolved.uk,
      countryNameEn: resolved.en,
    };
    if (song.points === undefined && song.juryPoints !== undefined && song.telePoints !== undefined) {
      song.points = song.juryPoints + song.telePoints;
    }

    // 1. Always merge by season + countryCode first whenever countryCode is known!
    if (song.season && song.countryCode !== 'XX') {
      const byCountryIdx = songs.findIndex(
        (prev) => prev.season === song.season && prev.countryCode === song.countryCode
      );
      if (byCountryIdx >= 0) {
        const prev = songs[byCountryIdx];
        const prevPlaceholder = isPlaceholderSongTitle(prev.songTitle) || prev.artist === '—';
        const nextPlaceholder = isPlaceholderSongTitle(song.songTitle) || song.artist === '—';
        const mergedPts = mergePoints(prev, song);
        songs[byCountryIdx] = {
          ...prev,
          artist: prevPlaceholder && !nextPlaceholder ? song.artist : prev.artist,
          songTitle: prevPlaceholder && !nextPlaceholder ? song.songTitle : prev.songTitle,
          year: prev.year || song.year,
          duration: prev.duration !== '03:00' ? prev.duration : song.duration,
          ...mergedPts,
        };
        return;
      }
    }

    const key = `${song.season || song.year || 'cur'}::${song.countryCode}::${song.artist.toLowerCase()}::${song.songTitle.toLowerCase()}`;
    const existingIdx = songIndex.get(key);
    if (existingIdx !== undefined) {
      const prev = songs[existingIdx];
      const mergedPts = mergePoints(prev, song);
      songs[existingIdx] = {
        ...prev,
        ...mergedPts,
        year: song.year || prev.year,
        duration: prev.duration !== '03:00' ? prev.duration : song.duration,
      };
      return;
    }

    songIndex.set(key, songs.length);
    songs.push(song);
  };

  const chronological = [...parsed.messages].sort((a, b) => (a.id || 0) - (b.id || 0));
  const skippedBreakdown = { service: 0, polls: 0, noise: 0, unmatched: 0 };

  for (const msg of chronological) {
    if (msg.type && msg.type !== 'message') {
      skippedBreakdown.service += 1;
      continue;
    }
    if (msg.poll) {
      skippedBreakdown.polls += 1;
      continue;
    }
    const primaryText = flattenExportText(msg.text).trim();
    const text = primaryText || flattenExportText(msg.text_entities).trim();
    const isAudio =
      msg.media_type === 'audio_file' ||
      (typeof msg.mime_type === 'string' && msg.mime_type.startsWith('audio/'));
    if (!text && !isAudio) {
      skippedBreakdown.service += 1;
      continue;
    }
    const publishedAt = safeIsoDate(msg.date);
    const parsedMsgId = Number(msg.id);
    const messageId = Number.isFinite(parsedMsgId) && parsedMsgId > 0 ? Math.floor(parsedMsgId) : songs.length + 1;

    const sectionChunks = text ? normalizeInlineEntriesAndSplitSections(text) : [''];
    let anyChunkMatched = false;

    for (let cIdx = 0; cIdx < sectionChunks.length; cIdx++) {
      const chunkText = sectionChunks[cIdx];
      const chunkMsgId = sectionChunks.length === 1 ? messageId : messageId * 100 + cIdx;

      const tableSongs = parseResultsTableLines({
        messageId: chunkMsgId,
        text: chunkText,
        publishedAt,
        fallbackSeason: rollingSeason,
      });

      const meta = extractSeasonMeta(chunkText, publishedAt);
      if (meta.season) {
        const nextNum = seasonNumber(meta.season);
        const curNum = seasonNumber(rollingSeason);
        // Avoid rewinding rollingSeason backward on congratulation/retrospective mentions unless it's an explicit results table
        if (nextNum >= curNum || tableSongs.length > 0) {
          rollingSeason = meta.season;
        }
      }

      if (tableSongs.length > 0) {
        // If earlier participant rows had no season yet (e.g. "ALL PARTICIPANTS" without "STARVISION 01")
        // and this Results table just revealed the season label, backfill & merge those matching rows!
        if (meta.season) {
          const tableCountryCodes = new Set(tableSongs.map((t) => t.countryCode).filter((c) => c !== 'XX'));
          const unassigned = songs.filter(
            (s) => !s.season && !s.plainBlackFlag && s.artist !== '—' && !isPlaceholderSongTitle(s.songTitle)
          );
          const overlap = unassigned.filter((s) => tableCountryCodes.has(s.countryCode));
          if (overlap.length >= 2 || (unassigned.length >= 3 && overlap.length === unassigned.length)) {
            for (const row of unassigned) {
              if (tableCountryCodes.has(row.countryCode)) {
                row.season = meta.season;
              }
            }
          }
        }
        for (const s of tableSongs) upsertSong(s);
        anyChunkMatched = true;
        continue;
      }

      const singleScore = parseSingleScoreReveal({
        messageId: chunkMsgId,
        text: chunkText,
        publishedAt,
        fallbackSeason: rollingSeason,
      });
      if (singleScore) {
        upsertSong(singleScore);
        anyChunkMatched = true;
        continue;
      }

      if (sectionChunks.length > 1) {
        // Multi-section message chunk that didn't parse as a table or score reveal
        continue;
      }

      if (!isAudio && !hasNewCountryTag(chunkText) && isAnnouncementOrNonSongPost(chunkText)) {
        skippedBreakdown.noise += 1;
        anyChunkMatched = true;
        continue;
      }

      // Never let a multi-line flagged/numbered list fall back to single-song parsing
      // (otherwise row 1's artist/song could be glued onto another row's flag)
      const flagLineCount = chunkText
        .split('\n')
        .filter((l) => Boolean(flagEmojiToCode(l)))
        .length;
      if (!isAudio && !hasNewCountryTag(chunkText) && flagLineCount >= 3) {
        skippedBreakdown.unmatched += 1;
        anyChunkMatched = true;
        continue;
      }

      const song = parseSongRecord({
        messageId: chunkMsgId,
        text: chunkText,
        publishedAt,
        fallbackSeason: rollingSeason,
        audio: isAudio
          ? {
              performer: msg.performer,
              title: msg.title,
              fileName: msg.file_name || (msg.file ? msg.file.split('/').pop() : undefined),
              duration: msg.duration_seconds,
            }
          : undefined,
      });

      if (!song) {
        skippedBreakdown.unmatched += 1;
        continue;
      }
      upsertSong(song);
      anyChunkMatched = true;
    }

    if (!anyChunkMatched && sectionChunks.length > 1) {
      skippedBreakdown.unmatched += 1;
    }
  }

  // Deterministic reconciliation for plain black flag (🏴) rows whose subdivision tag was stripped
  // by clipboard copy: only merge when a season has EXACTLY 1 plain 🏴 row and EXACTLY 1 unmatched ENG/SCT/WLS row.
  const subCodes = new Set(['ENG', 'SCT', 'WLS']);
  const seasonsWithBlackFlag = new Set(
    songs.filter((s) => s.plainBlackFlag && s.season).map((s) => s.season as string)
  );
  for (const sKey of seasonsWithBlackFlag) {
    const blackRows = songs.filter((s) => s.plainBlackFlag && s.season === sKey);
    const missingSubRows = songs.filter(
      (s) =>
        s.season === sKey &&
        !s.plainBlackFlag &&
        subCodes.has(s.countryCode) &&
        (s.artist === '—' || isPlaceholderSongTitle(s.songTitle))
    );
    if (blackRows.length === 1 && missingSubRows.length === 1) {
      missingSubRows[0].artist = blackRows[0].artist;
      missingSubRows[0].songTitle = blackRows[0].songTitle;
    }
  }

  // Finalize: fill points from jury+tele where needed, discard orphan junk rows, strip internal fields
  const finalizedSongs: ParsedTelegramSong[] = songs
    .filter((s) => {
      if (s.plainBlackFlag) return false;
      const hasScore = s.points !== undefined || s.juryPoints !== undefined || s.telePoints !== undefined || s.rank !== undefined;
      if (s.countryCode === 'XX' && !hasScore && (isPlaceholderSongTitle(s.songTitle) || s.artist === '—' || s.artist === 'Невідомий артист')) {
        return false;
      }
      return true;
    })
    .map(({ tableKind: _tk, plainBlackFlag: _pb, ...rest }) => {
      void _tk;
      void _pb;
      if (rest.points === undefined) {
        if (rest.juryPoints !== undefined || rest.telePoints !== undefined) {
          rest.points = (rest.juryPoints || 0) + (rest.telePoints || 0);
        }
      }
      return rest;
    });

  const groupMap = new Map<string, { key: string; label: string; year: string; songs: ParsedTelegramSong[] }>();
  for (const s of finalizedSongs) {
    const key = s.season || (s.year ? `Y${s.year}` : 'UNSORTED');
    const label = s.season ? `STARVISION ${s.season.replace(/^SV/, '')}` : s.year ? `Сезон ${s.year}` : 'Поточний / без сезону';
    const yr = s.year || safeYearFromIso(s.publishedAt);
    let group = groupMap.get(key);
    if (!group) {
      group = { key, label, year: yr, songs: [] };
      groupMap.set(key, group);
    }
    group.songs.push(s);
  }

  // Sort each group accurately by rank ascending, then points descending
  for (const g of groupMap.values()) {
    g.songs.sort((a, b) => {
      const ra = a.rank ?? 999;
      const rb = b.rank ?? 999;
      if (ra !== rb) return ra - rb;
      return (b.points ?? -1) - (a.points ?? -1);
    });
  }

  const seasonGroups = Array.from(groupMap.values()).sort((a, b) => a.key.localeCompare(b.key));
  const skippedMessages =
    skippedBreakdown.service +
    skippedBreakdown.polls +
    skippedBreakdown.noise +
    skippedBreakdown.unmatched;

  return {
    channelName: parsed.name || 'Telegram',
    totalMessages: parsed.messages.length,
    skippedMessages,
    skippedBreakdown,
    songs: finalizedSongs,
    seasonGroups,
  };
}

/**
 * Parses raw pasted text (one or many seasons, with or without line breaks)
 * using the exact same parser pipeline as Telegram Desktop result.json exports.
 */
export function parseTelegramPlainText(rawText: string): TelegramExportParseResult {
  const payload = {
    name: 'Вставлений текст',
    messages: [
      {
        id: 1,
        type: 'message',
        date: new Date().toISOString(),
        text: rawText,
      },
    ],
  };
  return parseTelegramDesktopExport(JSON.stringify(payload));
}
