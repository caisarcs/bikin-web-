// Tes murni untuk model atmosfer; tidak memerlukan browser atau GPU.
const A = require('../game/raft/js/atmosphere-core.js');
let pass = 0, fail = 0; const bad = [];
const t = (name, ok, info) => { if (ok) pass++; else { fail++; bad.push(name + (info === undefined ? '' : ' -> ' + info)); } };
const finite = x => Number.isFinite(x);

t('quality map memiliki Basic/Low/High/Ultra', A.QUALITY.basic === 0 && A.QUALITY.low === 1 && A.QUALITY.high === 2 && A.QUALITY.ultra === 3 && A.QUALITY_LABEL[3] === 'Ultra');
t('air mass zenith mendekati satu dan horizon dibatasi', A.airMass(1) >= 0.98 && A.airMass(1) <= 1.02 && A.airMass(0) <= 18.3 && A.airMass(0) > 18);
t('air mass tidak negatif dan monoton ke arah horizon', A.airMass(.9) < A.airMass(.4) && A.airMass(.4) < A.airMass(.05) && A.airMass(-1) === A.airMass(0));
t('Rayleigh phase simetris dan selalu positif', A.rayleighPhase(-.7) === A.rayleighPhase(.7) && A.rayleighPhase(0) > 0 && A.rayleighPhase(1) > A.rayleighPhase(0));
t('Mie forward scattering lebih kuat menuju sumber cahaya', A.miePhase(1, .78) > A.miePhase(0, .78) && A.miePhase(0, .78) > 0);
t('Mie anisotropy membatasi g agar stabil', finite(A.miePhase(1, 9)) && finite(A.miePhase(-1, -4)));
const noon = A.evaluate({ quality: 2, sunElevation: .8, cloudCover: .15, fog: 0, rain: 0, wind: 1 });
const sunset = A.evaluate({ quality: 2, sunElevation: .01, cloudCover: .15, fog: 0, rain: 0, wind: 1 });
const night = A.evaluate({ quality: 2, sunElevation: -.6, cloudCover: .15, fog: 0, rain: 0, wind: 1 });
t('siang punya sunlight besar, malam mematikan direct sunlight', noon.sunlight > .99 && night.sunlight === 0);
t('twilight naik di dekat horizon dibanding siang dan tengah malam', sunset.twilight > noon.twilight && sunset.twilight > night.twilight);
t('matahari dekat horizon mengalami extinction lebih kuat', sunset.sunTransmission < noon.sunTransmission);
const storm = A.evaluate({ quality: 3, sunElevation: .3, cloudCover: 1, fog: .018, rain: 1, wind: 2 });
t('awan/hujan/kabut meningkatkan turbidity dan fog', storm.aerosolTurbidity > noon.aerosolTurbidity && storm.fogDensity > noon.fogDensity && storm.haze > noon.haze);
t('kualitas ultra mengaktifkan pendekatan multiple scattering', storm.multipleScatterApproximation && !noon.multipleScatterApproximation);
t('Basic mematikan hamburan tambahan tetapi mempertahankan kalkulasi aman', !A.evaluate({ quality: 0, sunElevation: 0 }).rayleighEnabled && A.evaluate({ quality: 0, sunElevation: 0 }).scatteringScale === 0);
t('semua parameter evaluate selalu finite dan bounded', Object.values(A.evaluate({ quality: 99, sunElevation: NaN, cloudCover: 3, rain: -1, fog: 1, wind: 99 })).filter(v => typeof v === 'number').every(finite) && storm.fogDensity <= .05 && storm.aerosolTurbidity <= 3.4);
console.log('atmosphere-core: lulus ' + pass + ', gagal ' + fail); bad.forEach(x => console.log('  GAGAL: ' + x)); process.exit(fail ? 1 : 0);
