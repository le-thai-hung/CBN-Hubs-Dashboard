const CANONICAL_PROVINCES = [
  'An Giang',
  'Bắc Ninh',
  'Cà Mau',
  'Cần Thơ',
  'Cao Bằng',
  'Đà Nẵng',
  'Đắk Lắk',
  'Điện Biên',
  'Đồng Nai',
  'Đồng Tháp',
  'Gia Lai',
  'Hà Nội',
  'Hà Tĩnh',
  'Hải Phòng',
  'Huế',
  'Hưng Yên',
  'Khánh Hòa',
  'Lai Châu',
  'Lâm Đồng',
  'Lạng Sơn',
  'Lào Cai',
  'Nghệ An',
  'Ninh Bình',
  'Phú Thọ',
  'Quảng Ngãi',
  'Quảng Ninh',
  'Quảng Trị',
  'Sơn La',
  'Tây Ninh',
  'Thái Nguyên',
  'Thanh Hóa',
  'TP. Hồ Chí Minh',
  'Tuyên Quang',
  'Vĩnh Long',
] as const;

// Maps both post-merger names and pre-merger 63 province names / common spellings to the 34 GeoJSON TinhThanh names
const PROVINCE_ALIASES: Record<string, string> = {
  // An Giang (An Giang, Kiên Giang)
  'an giang': 'An Giang',
  'kiên giang': 'An Giang',
  'kien giang': 'An Giang',

  // Bắc Ninh (Bắc Ninh, Bắc Giang)
  'bắc ninh': 'Bắc Ninh',
  'bac ninh': 'Bắc Ninh',
  'bắc giang': 'Bắc Ninh',
  'bac giang': 'Bắc Ninh',

  // Cà Mau (Cà Mau, Bạc Liêu)
  'cà mau': 'Cà Mau',
  'ca mau': 'Cà Mau',
  'bạc liêu': 'Cà Mau',
  'bac lieu': 'Cà Mau',

  // Cần Thơ (Cần Thơ, Sóc Trăng, Hậu Giang)
  'cần thơ': 'Cần Thơ',
  'can tho': 'Cần Thơ',
  'sóc trăng': 'Cần Thơ',
  'soc trang': 'Cần Thơ',
  'hậu giang': 'Cần Thơ',
  'hau giang': 'Cần Thơ',

  // Cao Bằng
  'cao bằng': 'Cao Bằng',
  'cao bang': 'Cao Bằng',

  // Đà Nẵng (Đà Nẵng, Quảng Nam)
  'đà nẵng': 'Đà Nẵng',
  'da nang': 'Đà Nẵng',
  'quảng nam': 'Đà Nẵng',
  'quang nam': 'Đà Nẵng',

  // Đắk Lắk (Đắk Lắk, Phú Yên)
  'đắk lắk': 'Đắk Lắk',
  'đăk lăk': 'Đắk Lắk',
  'dak lak': 'Đắk Lắk',
  'daklak': 'Đắk Lắk',
  'phú yên': 'Đắk Lắk',
  'phu yen': 'Đắk Lắk',

  // Điện Biên
  'điện biên': 'Điện Biên',
  'dien bien': 'Điện Biên',

  // Đồng Nai (Đồng Nai, Bình Phước)
  'đồng nai': 'Đồng Nai',
  'dong nai': 'Đồng Nai',
  'bình phước': 'Đồng Nai',
  'binh phuoc': 'Đồng Nai',

  // Đồng Tháp (Đồng Tháp, Tiền Giang - GeoJSON Ma 31)
  'đồng tháp': 'Đồng Tháp',
  'dong thap': 'Đồng Tháp',
  'tiền giang': 'Đồng Tháp',
  'tien giang': 'Đồng Tháp',

  // Gia Lai (Gia Lai, Bình Định)
  'gia lai': 'Gia Lai',
  'bình định': 'Gia Lai',
  'binh dinh': 'Gia Lai',

  // Hà Nội
  'hà nội': 'Hà Nội',
  'ha noi': 'Hà Nội',
  'hanoi': 'Hà Nội',

  // Hà Tĩnh
  'hà tĩnh': 'Hà Tĩnh',
  'ha tinh': 'Hà Tĩnh',

  // Hải Phòng (Hải Phòng, Hải Dương)
  'hải phòng': 'Hải Phòng',
  'hai phong': 'Hải Phòng',
  'hải dương': 'Hải Phòng',
  'hai duong': 'Hải Phòng',

  // Huế
  'huế': 'Huế',
  'hue': 'Huế',
  'thừa thiên huế': 'Huế',
  'thua thien hue': 'Huế',
  'thừa thiên - huế': 'Huế',

  // Hưng Yên (Hưng Yên, Thái Bình)
  'hưng yên': 'Hưng Yên',
  'hung yen': 'Hưng Yên',
  'thái bình': 'Hưng Yên',
  'thai binh': 'Hưng Yên',

  // Khánh Hòa (Khánh Hòa, Ninh Thuận)
  'khánh hòa': 'Khánh Hòa',
  'khánh hoà': 'Khánh Hòa',
  'khanh hoa': 'Khánh Hòa',
  'ninh thuận': 'Khánh Hòa',
  'ninh thuan': 'Khánh Hòa',

  // Lai Châu
  'lai châu': 'Lai Châu',
  'lai chau': 'Lai Châu',

  // Lâm Đồng (Lâm Đồng, Đắk Nông, Bình Thuận)
  'lâm đồng': 'Lâm Đồng',
  'lam dong': 'Lâm Đồng',
  'đắk nông': 'Lâm Đồng',
  'đăk nông': 'Lâm Đồng',
  'dak nong': 'Lâm Đồng',
  'bình thuận': 'Lâm Đồng',
  'binh thuan': 'Lâm Đồng',

  // Lạng Sơn
  'lạng sơn': 'Lạng Sơn',
  'lang son': 'Lạng Sơn',

  // Lào Cai (Lào Cai, Yên Bái)
  'lào cai': 'Lào Cai',
  'lao cai': 'Lào Cai',
  'yên bái': 'Lào Cai',
  'yen bai': 'Lào Cai',

  // Nghệ An
  'nghệ an': 'Nghệ An',
  'nghe an': 'Nghệ An',

  // Ninh Bình (Ninh Bình, Hà Nam, Nam Định)
  'ninh bình': 'Ninh Bình',
  'ninh binh': 'Ninh Bình',
  'hà nam': 'Ninh Bình',
  'ha nam': 'Ninh Bình',
  'nam định': 'Ninh Bình',
  'nam dinh': 'Ninh Bình',

  // Phú Thọ (Phú Thọ, Vĩnh Phúc, Hòa Bình)
  'phú thọ': 'Phú Thọ',
  'phu tho': 'Phú Thọ',
  'vĩnh phúc': 'Phú Thọ',
  'vinh phuc': 'Phú Thọ',
  'hòa bình': 'Phú Thọ',
  'hoà bình': 'Phú Thọ',
  'hoa binh': 'Phú Thọ',

  // Quảng Ngãi (Quảng Ngãi, Kon Tum)
  'quảng ngãi': 'Quảng Ngãi',
  'quang ngai': 'Quảng Ngãi',
  'kon tum': 'Quảng Ngãi',
  'kontum': 'Quảng Ngãi',

  // Quảng Ninh
  'quảng ninh': 'Quảng Ninh',
  'quang ninh': 'Quảng Ninh',

  // Quảng Trị (Quảng Trị, Quảng Bình)
  'quảng trị': 'Quảng Trị',
  'quang tri': 'Quảng Trị',
  'quảng bình': 'Quảng Trị',
  'quang binh': 'Quảng Trị',

  // Sơn La
  'sơn la': 'Sơn La',
  'son la': 'Sơn La',

  // Tây Ninh (Tây Ninh, Long An)
  'tây ninh': 'Tây Ninh',
  'tay ninh': 'Tây Ninh',
  'long an': 'Tây Ninh',

  // Thái Nguyên (Thái Nguyên, Bắc Kạn)
  'thái nguyên': 'Thái Nguyên',
  'thai nguyen': 'Thái Nguyên',
  'bắc kạn': 'Thái Nguyên',
  'bac kan': 'Thái Nguyên',

  // Thanh Hóa
  'thanh hóa': 'Thanh Hóa',
  'thanh hoá': 'Thanh Hóa',
  'thanh hoa': 'Thanh Hóa',

  // TP. Hồ Chí Minh (TP HCM, Bình Dương, Bà Rịa - Vũng Tàu)
  'tp. hồ chí minh': 'TP. Hồ Chí Minh',
  'tp hồ chí minh': 'TP. Hồ Chí Minh',
  'tp.hcm': 'TP. Hồ Chí Minh',
  'tp hcm': 'TP. Hồ Chí Minh',
  'tphcm': 'TP. Hồ Chí Minh',
  'hồ chí minh': 'TP. Hồ Chí Minh',
  'ho chi minh': 'TP. Hồ Chí Minh',
  'hcm': 'TP. Hồ Chí Minh',
  'sài gòn': 'TP. Hồ Chí Minh',
  'bình dương': 'TP. Hồ Chí Minh',
  'binh duong': 'TP. Hồ Chí Minh',
  'bà rịa - vũng tàu': 'TP. Hồ Chí Minh',
  'bà rịa vũng tàu': 'TP. Hồ Chí Minh',
  'ba ria - vung tau': 'TP. Hồ Chí Minh',
  'ba ria vung tau': 'TP. Hồ Chí Minh',
  'vũng tàu': 'TP. Hồ Chí Minh',
  'vung tau': 'TP. Hồ Chí Minh',

  // Tuyên Quang (Tuyên Quang, Hà Giang)
  'tuyên quang': 'Tuyên Quang',
  'tuyen quang': 'Tuyên Quang',
  'hà giang': 'Tuyên Quang',
  'ha giang': 'Tuyên Quang',

  // Vĩnh Long (Vĩnh Long, Trà Vinh, Bến Tre)
  'vĩnh long': 'Vĩnh Long',
  'vinh long': 'Vĩnh Long',
  'trà vinh': 'Vĩnh Long',
  'tra vinh': 'Vĩnh Long',
  'bến tre': 'Vĩnh Long',
  'ben tre': 'Vĩnh Long',
};

function stripAdminPrefix(segment: string): string {
  return segment
    .trim()
    .replace(/^(tỉnh|tinh|thành phố|thanh pho|tp\.|tp)\s+/i, '')
    .trim()
    .toLowerCase();
}

export function matchProvinceAlias(raw: string): string | null {
  if (!raw) return null;
  const lowered = raw.trim().toLowerCase();
  if (PROVINCE_ALIASES[lowered]) return PROVINCE_ALIASES[lowered];

  const stripped = stripAdminPrefix(raw);
  if (PROVINCE_ALIASES[stripped]) return PROVINCE_ALIASES[stripped];

  for (const prov of CANONICAL_PROVINCES) {
    if (prov.toLowerCase() === stripped || prov.toLowerCase() === lowered) {
      return prov;
    }
  }
  return null;
}

/**
 * Extracts province name from a full Vietnamese address string by scanning
 * comma-separated segments from right to left (prioritizing explicit "Tỉnh / Thành phố / TP.").
 */
export function extractProvinceFromAddress(address: string): string | null {
  if (!address) return null;
  const segments = address
    .split(/[,;\n-]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  // Pass 1: Look from right to left for segments with explicit "Tỉnh ..." or "Thành phố / TP ..."
  for (let i = segments.length - 1; i >= 0; i--) {
    const seg = segments[i];
    if (/^(tỉnh|tinh|thành phố|thanh pho|tp\.?|hồ chí minh)/i.test(seg)) {
      const matched = matchProvinceAlias(seg);
      if (matched) return matched;
    }
  }

  // Pass 2: Look from right to left (starting from the end) for any direct alias match
  for (let i = segments.length - 1; i >= 0; i--) {
    const matched = matchProvinceAlias(segments[i]);
    if (matched) return matched;
  }

  // Pass 3: Substring search at the end of the address for multi-word province names
  const lowerAddr = address.toLowerCase();
  const sortedKeys = Object.keys(PROVINCE_ALIASES).sort((a, b) => b.length - a.length);
  let bestIndex = -1;
  let bestProvince: string | null = null;
  for (const key of sortedKeys) {
    if (key.length < 4) continue;
    const idx = lowerAddr.lastIndexOf(key);
    if (idx > bestIndex) {
      bestIndex = idx;
      bestProvince = PROVINCE_ALIASES[key];
    }
  }
  return bestProvince;
}

/**
 * Resolves the canonical GeoJSON province name for a hub.
 * Prioritizes the province explicitly present in `address` so that editing
 * a hub's address in Excel automatically moves/updates it on the map.
 */
export function resolveHubProvince(address: string, provinceCol: string): string {
  const fromAddress = extractProvinceFromAddress(address);
  if (fromAddress) return fromAddress;

  const fromCol = matchProvinceAlias(provinceCol);
  if (fromCol) return fromCol;

  return provinceCol.trim();
}
