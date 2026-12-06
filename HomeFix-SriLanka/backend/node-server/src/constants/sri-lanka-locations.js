export const SRI_LANKA_DISTRICTS = [
  { name: 'Ampara', cities: ['Ampara', 'Akkaraipattu', 'Kalmunai'] },
  { name: 'Anuradhapura', cities: ['Anuradhapura', 'Kekirawa'] },
  { name: 'Badulla', cities: ['Badulla', 'Bandarawela', 'Haputale'] },
  { name: 'Batticaloa', cities: ['Batticaloa', 'Eravur', 'Kattankudy'] },
  {
    name: 'Colombo',
    cities: ['Colombo', 'Dehiwala-Mount Lavinia', 'Maharagama', 'Moratuwa', 'Nugegoda', 'Sri Jayawardenepura Kotte'],
  },
  { name: 'Galle', cities: ['Galle', 'Ambalangoda', 'Hikkaduwa'] },
  { name: 'Gampaha', cities: ['Gampaha', 'Ja-Ela', 'Kadawatha', 'Negombo', 'Wattala'] },
  { name: 'Hambantota', cities: ['Hambantota', 'Tangalle', 'Tissamaharama'] },
  { name: 'Jaffna', cities: ['Jaffna', 'Chavakachcheri'] },
  { name: 'Kalutara', cities: ['Kalutara', 'Beruwala', 'Horana', 'Panadura'] },
  { name: 'Kandy', cities: ['Kandy', 'Katugastota', 'Peradeniya'] },
  { name: 'Kegalle', cities: ['Kegalle', 'Mawanella', 'Warakapola'] },
  { name: 'Kilinochchi', cities: ['Kilinochchi', 'Paranthan'] },
  { name: 'Kurunegala', cities: ['Kurunegala', 'Kuliyapitiya', 'Narammala'] },
  { name: 'Mannar', cities: ['Mannar', 'Pesalai'] },
  { name: 'Matale', cities: ['Matale', 'Dambulla', 'Sigiriya'] },
  { name: 'Matara', cities: ['Matara', 'Akuressa', 'Weligama'] },
  { name: 'Monaragala', cities: ['Monaragala', 'Bibile', 'Wellawaya'] },
  { name: 'Mullaitivu', cities: ['Mullaitivu', 'Mankulam'] },
  { name: 'Nuwara Eliya', cities: ['Nuwara Eliya', 'Hatton', 'Talawakele'] },
  { name: 'Polonnaruwa', cities: ['Polonnaruwa', 'Hingurakgoda', 'Kaduruwela'] },
  { name: 'Puttalam', cities: ['Puttalam', 'Chilaw', 'Wennappuwa'] },
  { name: 'Ratnapura', cities: ['Ratnapura', 'Balangoda', 'Embilipitiya'] },
  { name: 'Trincomalee', cities: ['Trincomalee', 'Kantale', 'Kinniya'] },
  { name: 'Vavuniya', cities: ['Vavuniya', 'Omanthai'] },
];

export function serviceAreasForDistrictMatching(serviceAreas = []) {
  const areas = serviceAreas.map((area) => String(area).trim().toLowerCase()).filter(Boolean);
  const matches = new Set(serviceAreas.map((area) => String(area).trim()).filter(Boolean));

  for (const district of SRI_LANKA_DISTRICTS) {
    const districtName = district.name.toLowerCase();
    const coversDistrict = areas.some((area) => (
      area === districtName ||
      district.cities.some((city) => {
        const cityName = city.toLowerCase();
        return area === cityName || area.startsWith(`${cityName} `);
      })
    ));

    if (coversDistrict) matches.add(district.name);
  }

  return [...matches];
}
