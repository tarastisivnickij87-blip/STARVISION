import { createRequire as __svCreateRequire } from 'module'; const require = __svCreateRequire(import.meta.url);
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var __commonJS = (cb, mod) => function __require2() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/jpeg-js/lib/encoder.js
var require_encoder = __commonJS({
  "node_modules/jpeg-js/lib/encoder.js"(exports, module) {
    var btoa = btoa || function(buf) {
      return Buffer.from(buf).toString("base64");
    };
    function JPEGEncoder(quality) {
      var self = this;
      var fround = Math.round;
      var ffloor = Math.floor;
      var YTable = new Array(64);
      var UVTable = new Array(64);
      var fdtbl_Y = new Array(64);
      var fdtbl_UV = new Array(64);
      var YDC_HT;
      var UVDC_HT;
      var YAC_HT;
      var UVAC_HT;
      var bitcode = new Array(65535);
      var category = new Array(65535);
      var outputfDCTQuant = new Array(64);
      var DU = new Array(64);
      var byteout = [];
      var bytenew = 0;
      var bytepos = 7;
      var YDU = new Array(64);
      var UDU = new Array(64);
      var VDU = new Array(64);
      var clt = new Array(256);
      var RGB_YUV_TABLE = new Array(2048);
      var currentQuality;
      var ZigZag = [
        0,
        1,
        5,
        6,
        14,
        15,
        27,
        28,
        2,
        4,
        7,
        13,
        16,
        26,
        29,
        42,
        3,
        8,
        12,
        17,
        25,
        30,
        41,
        43,
        9,
        11,
        18,
        24,
        31,
        40,
        44,
        53,
        10,
        19,
        23,
        32,
        39,
        45,
        52,
        54,
        20,
        22,
        33,
        38,
        46,
        51,
        55,
        60,
        21,
        34,
        37,
        47,
        50,
        56,
        59,
        61,
        35,
        36,
        48,
        49,
        57,
        58,
        62,
        63
      ];
      var std_dc_luminance_nrcodes = [0, 0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0];
      var std_dc_luminance_values = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
      var std_ac_luminance_nrcodes = [0, 0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 125];
      var std_ac_luminance_values = [
        1,
        2,
        3,
        0,
        4,
        17,
        5,
        18,
        33,
        49,
        65,
        6,
        19,
        81,
        97,
        7,
        34,
        113,
        20,
        50,
        129,
        145,
        161,
        8,
        35,
        66,
        177,
        193,
        21,
        82,
        209,
        240,
        36,
        51,
        98,
        114,
        130,
        9,
        10,
        22,
        23,
        24,
        25,
        26,
        37,
        38,
        39,
        40,
        41,
        42,
        52,
        53,
        54,
        55,
        56,
        57,
        58,
        67,
        68,
        69,
        70,
        71,
        72,
        73,
        74,
        83,
        84,
        85,
        86,
        87,
        88,
        89,
        90,
        99,
        100,
        101,
        102,
        103,
        104,
        105,
        106,
        115,
        116,
        117,
        118,
        119,
        120,
        121,
        122,
        131,
        132,
        133,
        134,
        135,
        136,
        137,
        138,
        146,
        147,
        148,
        149,
        150,
        151,
        152,
        153,
        154,
        162,
        163,
        164,
        165,
        166,
        167,
        168,
        169,
        170,
        178,
        179,
        180,
        181,
        182,
        183,
        184,
        185,
        186,
        194,
        195,
        196,
        197,
        198,
        199,
        200,
        201,
        202,
        210,
        211,
        212,
        213,
        214,
        215,
        216,
        217,
        218,
        225,
        226,
        227,
        228,
        229,
        230,
        231,
        232,
        233,
        234,
        241,
        242,
        243,
        244,
        245,
        246,
        247,
        248,
        249,
        250
      ];
      var std_dc_chrominance_nrcodes = [0, 0, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0];
      var std_dc_chrominance_values = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
      var std_ac_chrominance_nrcodes = [0, 0, 2, 1, 2, 4, 4, 3, 4, 7, 5, 4, 4, 0, 1, 2, 119];
      var std_ac_chrominance_values = [
        0,
        1,
        2,
        3,
        17,
        4,
        5,
        33,
        49,
        6,
        18,
        65,
        81,
        7,
        97,
        113,
        19,
        34,
        50,
        129,
        8,
        20,
        66,
        145,
        161,
        177,
        193,
        9,
        35,
        51,
        82,
        240,
        21,
        98,
        114,
        209,
        10,
        22,
        36,
        52,
        225,
        37,
        241,
        23,
        24,
        25,
        26,
        38,
        39,
        40,
        41,
        42,
        53,
        54,
        55,
        56,
        57,
        58,
        67,
        68,
        69,
        70,
        71,
        72,
        73,
        74,
        83,
        84,
        85,
        86,
        87,
        88,
        89,
        90,
        99,
        100,
        101,
        102,
        103,
        104,
        105,
        106,
        115,
        116,
        117,
        118,
        119,
        120,
        121,
        122,
        130,
        131,
        132,
        133,
        134,
        135,
        136,
        137,
        138,
        146,
        147,
        148,
        149,
        150,
        151,
        152,
        153,
        154,
        162,
        163,
        164,
        165,
        166,
        167,
        168,
        169,
        170,
        178,
        179,
        180,
        181,
        182,
        183,
        184,
        185,
        186,
        194,
        195,
        196,
        197,
        198,
        199,
        200,
        201,
        202,
        210,
        211,
        212,
        213,
        214,
        215,
        216,
        217,
        218,
        226,
        227,
        228,
        229,
        230,
        231,
        232,
        233,
        234,
        242,
        243,
        244,
        245,
        246,
        247,
        248,
        249,
        250
      ];
      function initQuantTables(sf) {
        var YQT = [
          16,
          11,
          10,
          16,
          24,
          40,
          51,
          61,
          12,
          12,
          14,
          19,
          26,
          58,
          60,
          55,
          14,
          13,
          16,
          24,
          40,
          57,
          69,
          56,
          14,
          17,
          22,
          29,
          51,
          87,
          80,
          62,
          18,
          22,
          37,
          56,
          68,
          109,
          103,
          77,
          24,
          35,
          55,
          64,
          81,
          104,
          113,
          92,
          49,
          64,
          78,
          87,
          103,
          121,
          120,
          101,
          72,
          92,
          95,
          98,
          112,
          100,
          103,
          99
        ];
        for (var i = 0; i < 64; i++) {
          var t = ffloor((YQT[i] * sf + 50) / 100);
          if (t < 1) {
            t = 1;
          } else if (t > 255) {
            t = 255;
          }
          YTable[ZigZag[i]] = t;
        }
        var UVQT = [
          17,
          18,
          24,
          47,
          99,
          99,
          99,
          99,
          18,
          21,
          26,
          66,
          99,
          99,
          99,
          99,
          24,
          26,
          56,
          99,
          99,
          99,
          99,
          99,
          47,
          66,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99,
          99
        ];
        for (var j = 0; j < 64; j++) {
          var u = ffloor((UVQT[j] * sf + 50) / 100);
          if (u < 1) {
            u = 1;
          } else if (u > 255) {
            u = 255;
          }
          UVTable[ZigZag[j]] = u;
        }
        var aasf = [
          1,
          1.387039845,
          1.306562965,
          1.175875602,
          1,
          0.785694958,
          0.5411961,
          0.275899379
        ];
        var k = 0;
        for (var row = 0; row < 8; row++) {
          for (var col = 0; col < 8; col++) {
            fdtbl_Y[k] = 1 / (YTable[ZigZag[k]] * aasf[row] * aasf[col] * 8);
            fdtbl_UV[k] = 1 / (UVTable[ZigZag[k]] * aasf[row] * aasf[col] * 8);
            k++;
          }
        }
      }
      function computeHuffmanTbl(nrcodes, std_table) {
        var codevalue = 0;
        var pos_in_table = 0;
        var HT = new Array();
        for (var k = 1; k <= 16; k++) {
          for (var j = 1; j <= nrcodes[k]; j++) {
            HT[std_table[pos_in_table]] = [];
            HT[std_table[pos_in_table]][0] = codevalue;
            HT[std_table[pos_in_table]][1] = k;
            pos_in_table++;
            codevalue++;
          }
          codevalue *= 2;
        }
        return HT;
      }
      function initHuffmanTbl() {
        YDC_HT = computeHuffmanTbl(std_dc_luminance_nrcodes, std_dc_luminance_values);
        UVDC_HT = computeHuffmanTbl(std_dc_chrominance_nrcodes, std_dc_chrominance_values);
        YAC_HT = computeHuffmanTbl(std_ac_luminance_nrcodes, std_ac_luminance_values);
        UVAC_HT = computeHuffmanTbl(std_ac_chrominance_nrcodes, std_ac_chrominance_values);
      }
      function initCategoryNumber() {
        var nrlower = 1;
        var nrupper = 2;
        for (var cat = 1; cat <= 15; cat++) {
          for (var nr = nrlower; nr < nrupper; nr++) {
            category[32767 + nr] = cat;
            bitcode[32767 + nr] = [];
            bitcode[32767 + nr][1] = cat;
            bitcode[32767 + nr][0] = nr;
          }
          for (var nrneg = -(nrupper - 1); nrneg <= -nrlower; nrneg++) {
            category[32767 + nrneg] = cat;
            bitcode[32767 + nrneg] = [];
            bitcode[32767 + nrneg][1] = cat;
            bitcode[32767 + nrneg][0] = nrupper - 1 + nrneg;
          }
          nrlower <<= 1;
          nrupper <<= 1;
        }
      }
      function initRGBYUVTable() {
        for (var i = 0; i < 256; i++) {
          RGB_YUV_TABLE[i] = 19595 * i;
          RGB_YUV_TABLE[i + 256 >> 0] = 38470 * i;
          RGB_YUV_TABLE[i + 512 >> 0] = 7471 * i + 32768;
          RGB_YUV_TABLE[i + 768 >> 0] = -11059 * i;
          RGB_YUV_TABLE[i + 1024 >> 0] = -21709 * i;
          RGB_YUV_TABLE[i + 1280 >> 0] = 32768 * i + 8421375;
          RGB_YUV_TABLE[i + 1536 >> 0] = -27439 * i;
          RGB_YUV_TABLE[i + 1792 >> 0] = -5329 * i;
        }
      }
      function writeBits(bs) {
        var value = bs[0];
        var posval = bs[1] - 1;
        while (posval >= 0) {
          if (value & 1 << posval) {
            bytenew |= 1 << bytepos;
          }
          posval--;
          bytepos--;
          if (bytepos < 0) {
            if (bytenew == 255) {
              writeByte(255);
              writeByte(0);
            } else {
              writeByte(bytenew);
            }
            bytepos = 7;
            bytenew = 0;
          }
        }
      }
      function writeByte(value) {
        byteout.push(value);
      }
      function writeWord(value) {
        writeByte(value >> 8 & 255);
        writeByte(value & 255);
      }
      function fDCTQuant(data, fdtbl) {
        var d0, d1, d2, d3, d4, d5, d6, d7;
        var dataOff = 0;
        var i;
        var I8 = 8;
        var I64 = 64;
        for (i = 0; i < I8; ++i) {
          d0 = data[dataOff];
          d1 = data[dataOff + 1];
          d2 = data[dataOff + 2];
          d3 = data[dataOff + 3];
          d4 = data[dataOff + 4];
          d5 = data[dataOff + 5];
          d6 = data[dataOff + 6];
          d7 = data[dataOff + 7];
          var tmp0 = d0 + d7;
          var tmp7 = d0 - d7;
          var tmp1 = d1 + d6;
          var tmp6 = d1 - d6;
          var tmp2 = d2 + d5;
          var tmp5 = d2 - d5;
          var tmp3 = d3 + d4;
          var tmp4 = d3 - d4;
          var tmp10 = tmp0 + tmp3;
          var tmp13 = tmp0 - tmp3;
          var tmp11 = tmp1 + tmp2;
          var tmp12 = tmp1 - tmp2;
          data[dataOff] = tmp10 + tmp11;
          data[dataOff + 4] = tmp10 - tmp11;
          var z1 = (tmp12 + tmp13) * 0.707106781;
          data[dataOff + 2] = tmp13 + z1;
          data[dataOff + 6] = tmp13 - z1;
          tmp10 = tmp4 + tmp5;
          tmp11 = tmp5 + tmp6;
          tmp12 = tmp6 + tmp7;
          var z5 = (tmp10 - tmp12) * 0.382683433;
          var z2 = 0.5411961 * tmp10 + z5;
          var z4 = 1.306562965 * tmp12 + z5;
          var z3 = tmp11 * 0.707106781;
          var z11 = tmp7 + z3;
          var z13 = tmp7 - z3;
          data[dataOff + 5] = z13 + z2;
          data[dataOff + 3] = z13 - z2;
          data[dataOff + 1] = z11 + z4;
          data[dataOff + 7] = z11 - z4;
          dataOff += 8;
        }
        dataOff = 0;
        for (i = 0; i < I8; ++i) {
          d0 = data[dataOff];
          d1 = data[dataOff + 8];
          d2 = data[dataOff + 16];
          d3 = data[dataOff + 24];
          d4 = data[dataOff + 32];
          d5 = data[dataOff + 40];
          d6 = data[dataOff + 48];
          d7 = data[dataOff + 56];
          var tmp0p2 = d0 + d7;
          var tmp7p2 = d0 - d7;
          var tmp1p2 = d1 + d6;
          var tmp6p2 = d1 - d6;
          var tmp2p2 = d2 + d5;
          var tmp5p2 = d2 - d5;
          var tmp3p2 = d3 + d4;
          var tmp4p2 = d3 - d4;
          var tmp10p2 = tmp0p2 + tmp3p2;
          var tmp13p2 = tmp0p2 - tmp3p2;
          var tmp11p2 = tmp1p2 + tmp2p2;
          var tmp12p2 = tmp1p2 - tmp2p2;
          data[dataOff] = tmp10p2 + tmp11p2;
          data[dataOff + 32] = tmp10p2 - tmp11p2;
          var z1p2 = (tmp12p2 + tmp13p2) * 0.707106781;
          data[dataOff + 16] = tmp13p2 + z1p2;
          data[dataOff + 48] = tmp13p2 - z1p2;
          tmp10p2 = tmp4p2 + tmp5p2;
          tmp11p2 = tmp5p2 + tmp6p2;
          tmp12p2 = tmp6p2 + tmp7p2;
          var z5p2 = (tmp10p2 - tmp12p2) * 0.382683433;
          var z2p2 = 0.5411961 * tmp10p2 + z5p2;
          var z4p2 = 1.306562965 * tmp12p2 + z5p2;
          var z3p2 = tmp11p2 * 0.707106781;
          var z11p2 = tmp7p2 + z3p2;
          var z13p2 = tmp7p2 - z3p2;
          data[dataOff + 40] = z13p2 + z2p2;
          data[dataOff + 24] = z13p2 - z2p2;
          data[dataOff + 8] = z11p2 + z4p2;
          data[dataOff + 56] = z11p2 - z4p2;
          dataOff++;
        }
        var fDCTQuant2;
        for (i = 0; i < I64; ++i) {
          fDCTQuant2 = data[i] * fdtbl[i];
          outputfDCTQuant[i] = fDCTQuant2 > 0 ? fDCTQuant2 + 0.5 | 0 : fDCTQuant2 - 0.5 | 0;
        }
        return outputfDCTQuant;
      }
      function writeAPP0() {
        writeWord(65504);
        writeWord(16);
        writeByte(74);
        writeByte(70);
        writeByte(73);
        writeByte(70);
        writeByte(0);
        writeByte(1);
        writeByte(1);
        writeByte(0);
        writeWord(1);
        writeWord(1);
        writeByte(0);
        writeByte(0);
      }
      function writeAPP1(exifBuffer) {
        if (!exifBuffer) return;
        writeWord(65505);
        if (exifBuffer[0] === 69 && exifBuffer[1] === 120 && exifBuffer[2] === 105 && exifBuffer[3] === 102) {
          writeWord(exifBuffer.length + 2);
        } else {
          writeWord(exifBuffer.length + 5 + 2);
          writeByte(69);
          writeByte(120);
          writeByte(105);
          writeByte(102);
          writeByte(0);
        }
        for (var i = 0; i < exifBuffer.length; i++) {
          writeByte(exifBuffer[i]);
        }
      }
      function writeSOF0(width, height) {
        writeWord(65472);
        writeWord(17);
        writeByte(8);
        writeWord(height);
        writeWord(width);
        writeByte(3);
        writeByte(1);
        writeByte(17);
        writeByte(0);
        writeByte(2);
        writeByte(17);
        writeByte(1);
        writeByte(3);
        writeByte(17);
        writeByte(1);
      }
      function writeDQT() {
        writeWord(65499);
        writeWord(132);
        writeByte(0);
        for (var i = 0; i < 64; i++) {
          writeByte(YTable[i]);
        }
        writeByte(1);
        for (var j = 0; j < 64; j++) {
          writeByte(UVTable[j]);
        }
      }
      function writeDHT() {
        writeWord(65476);
        writeWord(418);
        writeByte(0);
        for (var i = 0; i < 16; i++) {
          writeByte(std_dc_luminance_nrcodes[i + 1]);
        }
        for (var j = 0; j <= 11; j++) {
          writeByte(std_dc_luminance_values[j]);
        }
        writeByte(16);
        for (var k = 0; k < 16; k++) {
          writeByte(std_ac_luminance_nrcodes[k + 1]);
        }
        for (var l = 0; l <= 161; l++) {
          writeByte(std_ac_luminance_values[l]);
        }
        writeByte(1);
        for (var m = 0; m < 16; m++) {
          writeByte(std_dc_chrominance_nrcodes[m + 1]);
        }
        for (var n = 0; n <= 11; n++) {
          writeByte(std_dc_chrominance_values[n]);
        }
        writeByte(17);
        for (var o = 0; o < 16; o++) {
          writeByte(std_ac_chrominance_nrcodes[o + 1]);
        }
        for (var p = 0; p <= 161; p++) {
          writeByte(std_ac_chrominance_values[p]);
        }
      }
      function writeCOM(comments) {
        if (typeof comments === "undefined" || comments.constructor !== Array) return;
        comments.forEach((e) => {
          if (typeof e !== "string") return;
          writeWord(65534);
          var l = e.length;
          writeWord(l + 2);
          var i;
          for (i = 0; i < l; i++)
            writeByte(e.charCodeAt(i));
        });
      }
      function writeSOS() {
        writeWord(65498);
        writeWord(12);
        writeByte(3);
        writeByte(1);
        writeByte(0);
        writeByte(2);
        writeByte(17);
        writeByte(3);
        writeByte(17);
        writeByte(0);
        writeByte(63);
        writeByte(0);
      }
      function processDU(CDU, fdtbl, DC, HTDC, HTAC) {
        var EOB = HTAC[0];
        var M16zeroes = HTAC[240];
        var pos;
        var I16 = 16;
        var I63 = 63;
        var I64 = 64;
        var DU_DCT = fDCTQuant(CDU, fdtbl);
        for (var j = 0; j < I64; ++j) {
          DU[ZigZag[j]] = DU_DCT[j];
        }
        var Diff = DU[0] - DC;
        DC = DU[0];
        if (Diff == 0) {
          writeBits(HTDC[0]);
        } else {
          pos = 32767 + Diff;
          writeBits(HTDC[category[pos]]);
          writeBits(bitcode[pos]);
        }
        var end0pos = 63;
        for (; end0pos > 0 && DU[end0pos] == 0; end0pos--) {
        }
        ;
        if (end0pos == 0) {
          writeBits(EOB);
          return DC;
        }
        var i = 1;
        var lng;
        while (i <= end0pos) {
          var startpos = i;
          for (; DU[i] == 0 && i <= end0pos; ++i) {
          }
          var nrzeroes = i - startpos;
          if (nrzeroes >= I16) {
            lng = nrzeroes >> 4;
            for (var nrmarker = 1; nrmarker <= lng; ++nrmarker)
              writeBits(M16zeroes);
            nrzeroes = nrzeroes & 15;
          }
          pos = 32767 + DU[i];
          writeBits(HTAC[(nrzeroes << 4) + category[pos]]);
          writeBits(bitcode[pos]);
          i++;
        }
        if (end0pos != I63) {
          writeBits(EOB);
        }
        return DC;
      }
      function initCharLookupTable() {
        var sfcc = String.fromCharCode;
        for (var i = 0; i < 256; i++) {
          clt[i] = sfcc(i);
        }
      }
      this.encode = function(image, quality2) {
        var time_start = (/* @__PURE__ */ new Date()).getTime();
        if (quality2) setQuality(quality2);
        byteout = new Array();
        bytenew = 0;
        bytepos = 7;
        writeWord(65496);
        writeAPP0();
        writeCOM(image.comments);
        writeAPP1(image.exifBuffer);
        writeDQT();
        writeSOF0(image.width, image.height);
        writeDHT();
        writeSOS();
        var DCY = 0;
        var DCU = 0;
        var DCV = 0;
        bytenew = 0;
        bytepos = 7;
        this.encode.displayName = "_encode_";
        var imageData = image.data;
        var width = image.width;
        var height = image.height;
        var quadWidth = width * 4;
        var tripleWidth = width * 3;
        var x, y = 0;
        var r, g, b;
        var start, p, col, row, pos;
        while (y < height) {
          x = 0;
          while (x < quadWidth) {
            start = quadWidth * y + x;
            p = start;
            col = -1;
            row = 0;
            for (pos = 0; pos < 64; pos++) {
              row = pos >> 3;
              col = (pos & 7) * 4;
              p = start + row * quadWidth + col;
              if (y + row >= height) {
                p -= quadWidth * (y + 1 + row - height);
              }
              if (x + col >= quadWidth) {
                p -= x + col - quadWidth + 4;
              }
              r = imageData[p++];
              g = imageData[p++];
              b = imageData[p++];
              YDU[pos] = (RGB_YUV_TABLE[r] + RGB_YUV_TABLE[g + 256 >> 0] + RGB_YUV_TABLE[b + 512 >> 0] >> 16) - 128;
              UDU[pos] = (RGB_YUV_TABLE[r + 768 >> 0] + RGB_YUV_TABLE[g + 1024 >> 0] + RGB_YUV_TABLE[b + 1280 >> 0] >> 16) - 128;
              VDU[pos] = (RGB_YUV_TABLE[r + 1280 >> 0] + RGB_YUV_TABLE[g + 1536 >> 0] + RGB_YUV_TABLE[b + 1792 >> 0] >> 16) - 128;
            }
            DCY = processDU(YDU, fdtbl_Y, DCY, YDC_HT, YAC_HT);
            DCU = processDU(UDU, fdtbl_UV, DCU, UVDC_HT, UVAC_HT);
            DCV = processDU(VDU, fdtbl_UV, DCV, UVDC_HT, UVAC_HT);
            x += 32;
          }
          y += 8;
        }
        if (bytepos >= 0) {
          var fillbits = [];
          fillbits[1] = bytepos + 1;
          fillbits[0] = (1 << bytepos + 1) - 1;
          writeBits(fillbits);
        }
        writeWord(65497);
        if (typeof module === "undefined") return new Uint8Array(byteout);
        return Buffer.from(byteout);
        var jpegDataUri = "data:image/jpeg;base64," + btoa(byteout.join(""));
        byteout = [];
        var duration = (/* @__PURE__ */ new Date()).getTime() - time_start;
        return jpegDataUri;
      };
      function setQuality(quality2) {
        if (quality2 <= 0) {
          quality2 = 1;
        }
        if (quality2 > 100) {
          quality2 = 100;
        }
        if (currentQuality == quality2) return;
        var sf = 0;
        if (quality2 < 50) {
          sf = Math.floor(5e3 / quality2);
        } else {
          sf = Math.floor(200 - quality2 * 2);
        }
        initQuantTables(sf);
        currentQuality = quality2;
      }
      function init() {
        var time_start = (/* @__PURE__ */ new Date()).getTime();
        if (!quality) quality = 50;
        initCharLookupTable();
        initHuffmanTbl();
        initCategoryNumber();
        initRGBYUVTable();
        setQuality(quality);
        var duration = (/* @__PURE__ */ new Date()).getTime() - time_start;
      }
      init();
    }
    if (typeof module !== "undefined") {
      module.exports = encode;
    } else if (typeof window !== "undefined") {
      window["jpeg-js"] = window["jpeg-js"] || {};
      window["jpeg-js"].encode = encode;
    }
    function encode(imgData, qu) {
      if (typeof qu === "undefined") qu = 50;
      var encoder = new JPEGEncoder(qu);
      var data = encoder.encode(imgData, qu);
      return {
        data,
        width: imgData.width,
        height: imgData.height
      };
    }
  }
});

// node_modules/jpeg-js/lib/decoder.js
var require_decoder = __commonJS({
  "node_modules/jpeg-js/lib/decoder.js"(exports, module) {
    var JpegImage = (function jpegImage() {
      "use strict";
      var dctZigZag = new Int32Array([
        0,
        1,
        8,
        16,
        9,
        2,
        3,
        10,
        17,
        24,
        32,
        25,
        18,
        11,
        4,
        5,
        12,
        19,
        26,
        33,
        40,
        48,
        41,
        34,
        27,
        20,
        13,
        6,
        7,
        14,
        21,
        28,
        35,
        42,
        49,
        56,
        57,
        50,
        43,
        36,
        29,
        22,
        15,
        23,
        30,
        37,
        44,
        51,
        58,
        59,
        52,
        45,
        38,
        31,
        39,
        46,
        53,
        60,
        61,
        54,
        47,
        55,
        62,
        63
      ]);
      var dctCos1 = 4017;
      var dctSin1 = 799;
      var dctCos3 = 3406;
      var dctSin3 = 2276;
      var dctCos6 = 1567;
      var dctSin6 = 3784;
      var dctSqrt2 = 5793;
      var dctSqrt1d2 = 2896;
      function constructor() {
      }
      function buildHuffmanTable(codeLengths, values) {
        var k = 0, code = [], i, j, length = 16;
        while (length > 0 && !codeLengths[length - 1])
          length--;
        code.push({ children: [], index: 0 });
        var p = code[0], q;
        for (i = 0; i < length; i++) {
          for (j = 0; j < codeLengths[i]; j++) {
            p = code.pop();
            p.children[p.index] = values[k];
            while (p.index > 0) {
              if (code.length === 0)
                throw new Error("Could not recreate Huffman Table");
              p = code.pop();
            }
            p.index++;
            code.push(p);
            while (code.length <= i) {
              code.push(q = { children: [], index: 0 });
              p.children[p.index] = q.children;
              p = q;
            }
            k++;
          }
          if (i + 1 < length) {
            code.push(q = { children: [], index: 0 });
            p.children[p.index] = q.children;
            p = q;
          }
        }
        return code[0].children;
      }
      function decodeScan(data, offset, frame, components, resetInterval, spectralStart, spectralEnd, successivePrev, successive, opts) {
        var precision = frame.precision;
        var samplesPerLine = frame.samplesPerLine;
        var scanLines = frame.scanLines;
        var mcusPerLine = frame.mcusPerLine;
        var progressive = frame.progressive;
        var maxH = frame.maxH, maxV = frame.maxV;
        var startOffset = offset, bitsData = 0, bitsCount = 0;
        function readBit() {
          if (bitsCount > 0) {
            bitsCount--;
            return bitsData >> bitsCount & 1;
          }
          bitsData = data[offset++];
          if (bitsData == 255) {
            var nextByte = data[offset++];
            if (nextByte) {
              throw new Error("unexpected marker: " + (bitsData << 8 | nextByte).toString(16));
            }
          }
          bitsCount = 7;
          return bitsData >>> 7;
        }
        function decodeHuffman(tree) {
          var node = tree, bit;
          while ((bit = readBit()) !== null) {
            node = node[bit];
            if (typeof node === "number")
              return node;
            if (typeof node !== "object")
              throw new Error("invalid huffman sequence");
          }
          return null;
        }
        function receive(length) {
          var n2 = 0;
          while (length > 0) {
            var bit = readBit();
            if (bit === null) return;
            n2 = n2 << 1 | bit;
            length--;
          }
          return n2;
        }
        function receiveAndExtend(length) {
          var n2 = receive(length);
          if (n2 >= 1 << length - 1)
            return n2;
          return n2 + (-1 << length) + 1;
        }
        function decodeBaseline(component2, zz) {
          var t = decodeHuffman(component2.huffmanTableDC);
          var diff = t === 0 ? 0 : receiveAndExtend(t);
          zz[0] = component2.pred += diff;
          var k2 = 1;
          while (k2 < 64) {
            var rs = decodeHuffman(component2.huffmanTableAC);
            var s = rs & 15, r = rs >> 4;
            if (s === 0) {
              if (r < 15)
                break;
              k2 += 16;
              continue;
            }
            k2 += r;
            var z = dctZigZag[k2];
            zz[z] = receiveAndExtend(s);
            k2++;
          }
        }
        function decodeDCFirst(component2, zz) {
          var t = decodeHuffman(component2.huffmanTableDC);
          var diff = t === 0 ? 0 : receiveAndExtend(t) << successive;
          zz[0] = component2.pred += diff;
        }
        function decodeDCSuccessive(component2, zz) {
          zz[0] |= readBit() << successive;
        }
        var eobrun = 0;
        function decodeACFirst(component2, zz) {
          if (eobrun > 0) {
            eobrun--;
            return;
          }
          var k2 = spectralStart, e = spectralEnd;
          while (k2 <= e) {
            var rs = decodeHuffman(component2.huffmanTableAC);
            var s = rs & 15, r = rs >> 4;
            if (s === 0) {
              if (r < 15) {
                eobrun = receive(r) + (1 << r) - 1;
                break;
              }
              k2 += 16;
              continue;
            }
            k2 += r;
            var z = dctZigZag[k2];
            zz[z] = receiveAndExtend(s) * (1 << successive);
            k2++;
          }
        }
        var successiveACState = 0, successiveACNextValue;
        function decodeACSuccessive(component2, zz) {
          var k2 = spectralStart, e = spectralEnd, r = 0;
          while (k2 <= e) {
            var z = dctZigZag[k2];
            var direction = zz[z] < 0 ? -1 : 1;
            switch (successiveACState) {
              case 0:
                var rs = decodeHuffman(component2.huffmanTableAC);
                var s = rs & 15, r = rs >> 4;
                if (s === 0) {
                  if (r < 15) {
                    eobrun = receive(r) + (1 << r);
                    successiveACState = 4;
                  } else {
                    r = 16;
                    successiveACState = 1;
                  }
                } else {
                  if (s !== 1)
                    throw new Error("invalid ACn encoding");
                  successiveACNextValue = receiveAndExtend(s);
                  successiveACState = r ? 2 : 3;
                }
                continue;
              case 1:
              // skipping r zero items
              case 2:
                if (zz[z])
                  zz[z] += (readBit() << successive) * direction;
                else {
                  r--;
                  if (r === 0)
                    successiveACState = successiveACState == 2 ? 3 : 0;
                }
                break;
              case 3:
                if (zz[z])
                  zz[z] += (readBit() << successive) * direction;
                else {
                  zz[z] = successiveACNextValue << successive;
                  successiveACState = 0;
                }
                break;
              case 4:
                if (zz[z])
                  zz[z] += (readBit() << successive) * direction;
                break;
            }
            k2++;
          }
          if (successiveACState === 4) {
            eobrun--;
            if (eobrun === 0)
              successiveACState = 0;
          }
        }
        function decodeMcu(component2, decode2, mcu2, row, col) {
          var mcuRow = mcu2 / mcusPerLine | 0;
          var mcuCol = mcu2 % mcusPerLine;
          var blockRow = mcuRow * component2.v + row;
          var blockCol = mcuCol * component2.h + col;
          if (component2.blocks[blockRow] === void 0 && opts.tolerantDecoding)
            return;
          decode2(component2, component2.blocks[blockRow][blockCol]);
        }
        function decodeBlock(component2, decode2, mcu2) {
          var blockRow = mcu2 / component2.blocksPerLine | 0;
          var blockCol = mcu2 % component2.blocksPerLine;
          if (component2.blocks[blockRow] === void 0 && opts.tolerantDecoding)
            return;
          decode2(component2, component2.blocks[blockRow][blockCol]);
        }
        var componentsLength = components.length;
        var component, i, j, k, n;
        var decodeFn;
        if (progressive) {
          if (spectralStart === 0)
            decodeFn = successivePrev === 0 ? decodeDCFirst : decodeDCSuccessive;
          else
            decodeFn = successivePrev === 0 ? decodeACFirst : decodeACSuccessive;
        } else {
          decodeFn = decodeBaseline;
        }
        var mcu = 0, marker;
        var mcuExpected;
        if (componentsLength == 1) {
          mcuExpected = components[0].blocksPerLine * components[0].blocksPerColumn;
        } else {
          mcuExpected = mcusPerLine * frame.mcusPerColumn;
        }
        if (!resetInterval) resetInterval = mcuExpected;
        var h, v;
        while (mcu < mcuExpected) {
          for (i = 0; i < componentsLength; i++)
            components[i].pred = 0;
          eobrun = 0;
          if (componentsLength == 1) {
            component = components[0];
            for (n = 0; n < resetInterval; n++) {
              decodeBlock(component, decodeFn, mcu);
              mcu++;
            }
          } else {
            for (n = 0; n < resetInterval; n++) {
              for (i = 0; i < componentsLength; i++) {
                component = components[i];
                h = component.h;
                v = component.v;
                for (j = 0; j < v; j++) {
                  for (k = 0; k < h; k++) {
                    decodeMcu(component, decodeFn, mcu, j, k);
                  }
                }
              }
              mcu++;
              if (mcu === mcuExpected) break;
            }
          }
          if (mcu === mcuExpected) {
            do {
              if (data[offset] === 255) {
                if (data[offset + 1] !== 0) {
                  break;
                }
              }
              offset += 1;
            } while (offset < data.length - 2);
          }
          bitsCount = 0;
          marker = data[offset] << 8 | data[offset + 1];
          if (marker < 65280) {
            throw new Error("marker was not found");
          }
          if (marker >= 65488 && marker <= 65495) {
            offset += 2;
          } else
            break;
        }
        return offset - startOffset;
      }
      function buildComponentData(frame, component) {
        var lines = [];
        var blocksPerLine = component.blocksPerLine;
        var blocksPerColumn = component.blocksPerColumn;
        var samplesPerLine = blocksPerLine << 3;
        var R = new Int32Array(64), r = new Uint8Array(64);
        function quantizeAndInverse(zz, dataOut, dataIn) {
          var qt = component.quantizationTable;
          var v0, v1, v2, v3, v4, v5, v6, v7, t;
          var p = dataIn;
          var i2;
          for (i2 = 0; i2 < 64; i2++)
            p[i2] = zz[i2] * qt[i2];
          for (i2 = 0; i2 < 8; ++i2) {
            var row = 8 * i2;
            if (p[1 + row] == 0 && p[2 + row] == 0 && p[3 + row] == 0 && p[4 + row] == 0 && p[5 + row] == 0 && p[6 + row] == 0 && p[7 + row] == 0) {
              t = dctSqrt2 * p[0 + row] + 512 >> 10;
              p[0 + row] = t;
              p[1 + row] = t;
              p[2 + row] = t;
              p[3 + row] = t;
              p[4 + row] = t;
              p[5 + row] = t;
              p[6 + row] = t;
              p[7 + row] = t;
              continue;
            }
            v0 = dctSqrt2 * p[0 + row] + 128 >> 8;
            v1 = dctSqrt2 * p[4 + row] + 128 >> 8;
            v2 = p[2 + row];
            v3 = p[6 + row];
            v4 = dctSqrt1d2 * (p[1 + row] - p[7 + row]) + 128 >> 8;
            v7 = dctSqrt1d2 * (p[1 + row] + p[7 + row]) + 128 >> 8;
            v5 = p[3 + row] << 4;
            v6 = p[5 + row] << 4;
            t = v0 - v1 + 1 >> 1;
            v0 = v0 + v1 + 1 >> 1;
            v1 = t;
            t = v2 * dctSin6 + v3 * dctCos6 + 128 >> 8;
            v2 = v2 * dctCos6 - v3 * dctSin6 + 128 >> 8;
            v3 = t;
            t = v4 - v6 + 1 >> 1;
            v4 = v4 + v6 + 1 >> 1;
            v6 = t;
            t = v7 + v5 + 1 >> 1;
            v5 = v7 - v5 + 1 >> 1;
            v7 = t;
            t = v0 - v3 + 1 >> 1;
            v0 = v0 + v3 + 1 >> 1;
            v3 = t;
            t = v1 - v2 + 1 >> 1;
            v1 = v1 + v2 + 1 >> 1;
            v2 = t;
            t = v4 * dctSin3 + v7 * dctCos3 + 2048 >> 12;
            v4 = v4 * dctCos3 - v7 * dctSin3 + 2048 >> 12;
            v7 = t;
            t = v5 * dctSin1 + v6 * dctCos1 + 2048 >> 12;
            v5 = v5 * dctCos1 - v6 * dctSin1 + 2048 >> 12;
            v6 = t;
            p[0 + row] = v0 + v7;
            p[7 + row] = v0 - v7;
            p[1 + row] = v1 + v6;
            p[6 + row] = v1 - v6;
            p[2 + row] = v2 + v5;
            p[5 + row] = v2 - v5;
            p[3 + row] = v3 + v4;
            p[4 + row] = v3 - v4;
          }
          for (i2 = 0; i2 < 8; ++i2) {
            var col = i2;
            if (p[1 * 8 + col] == 0 && p[2 * 8 + col] == 0 && p[3 * 8 + col] == 0 && p[4 * 8 + col] == 0 && p[5 * 8 + col] == 0 && p[6 * 8 + col] == 0 && p[7 * 8 + col] == 0) {
              t = dctSqrt2 * dataIn[i2 + 0] + 8192 >> 14;
              p[0 * 8 + col] = t;
              p[1 * 8 + col] = t;
              p[2 * 8 + col] = t;
              p[3 * 8 + col] = t;
              p[4 * 8 + col] = t;
              p[5 * 8 + col] = t;
              p[6 * 8 + col] = t;
              p[7 * 8 + col] = t;
              continue;
            }
            v0 = dctSqrt2 * p[0 * 8 + col] + 2048 >> 12;
            v1 = dctSqrt2 * p[4 * 8 + col] + 2048 >> 12;
            v2 = p[2 * 8 + col];
            v3 = p[6 * 8 + col];
            v4 = dctSqrt1d2 * (p[1 * 8 + col] - p[7 * 8 + col]) + 2048 >> 12;
            v7 = dctSqrt1d2 * (p[1 * 8 + col] + p[7 * 8 + col]) + 2048 >> 12;
            v5 = p[3 * 8 + col];
            v6 = p[5 * 8 + col];
            t = v0 - v1 + 1 >> 1;
            v0 = v0 + v1 + 1 >> 1;
            v1 = t;
            t = v2 * dctSin6 + v3 * dctCos6 + 2048 >> 12;
            v2 = v2 * dctCos6 - v3 * dctSin6 + 2048 >> 12;
            v3 = t;
            t = v4 - v6 + 1 >> 1;
            v4 = v4 + v6 + 1 >> 1;
            v6 = t;
            t = v7 + v5 + 1 >> 1;
            v5 = v7 - v5 + 1 >> 1;
            v7 = t;
            t = v0 - v3 + 1 >> 1;
            v0 = v0 + v3 + 1 >> 1;
            v3 = t;
            t = v1 - v2 + 1 >> 1;
            v1 = v1 + v2 + 1 >> 1;
            v2 = t;
            t = v4 * dctSin3 + v7 * dctCos3 + 2048 >> 12;
            v4 = v4 * dctCos3 - v7 * dctSin3 + 2048 >> 12;
            v7 = t;
            t = v5 * dctSin1 + v6 * dctCos1 + 2048 >> 12;
            v5 = v5 * dctCos1 - v6 * dctSin1 + 2048 >> 12;
            v6 = t;
            p[0 * 8 + col] = v0 + v7;
            p[7 * 8 + col] = v0 - v7;
            p[1 * 8 + col] = v1 + v6;
            p[6 * 8 + col] = v1 - v6;
            p[2 * 8 + col] = v2 + v5;
            p[5 * 8 + col] = v2 - v5;
            p[3 * 8 + col] = v3 + v4;
            p[4 * 8 + col] = v3 - v4;
          }
          for (i2 = 0; i2 < 64; ++i2) {
            var sample2 = 128 + (p[i2] + 8 >> 4);
            dataOut[i2] = sample2 < 0 ? 0 : sample2 > 255 ? 255 : sample2;
          }
        }
        requestMemoryAllocation(samplesPerLine * blocksPerColumn * 8);
        var i, j;
        for (var blockRow = 0; blockRow < blocksPerColumn; blockRow++) {
          var scanLine = blockRow << 3;
          for (i = 0; i < 8; i++)
            lines.push(new Uint8Array(samplesPerLine));
          for (var blockCol = 0; blockCol < blocksPerLine; blockCol++) {
            quantizeAndInverse(component.blocks[blockRow][blockCol], r, R);
            var offset = 0, sample = blockCol << 3;
            for (j = 0; j < 8; j++) {
              var line = lines[scanLine + j];
              for (i = 0; i < 8; i++)
                line[sample + i] = r[offset++];
            }
          }
        }
        return lines;
      }
      function clampTo8bit(a) {
        return a < 0 ? 0 : a > 255 ? 255 : a;
      }
      constructor.prototype = {
        load: function load(path3) {
          var xhr = new XMLHttpRequest();
          xhr.open("GET", path3, true);
          xhr.responseType = "arraybuffer";
          xhr.onload = (function() {
            var data = new Uint8Array(xhr.response || xhr.mozResponseArrayBuffer);
            this.parse(data);
            if (this.onload)
              this.onload();
          }).bind(this);
          xhr.send(null);
        },
        parse: function parse(data) {
          var maxResolutionInPixels = this.opts.maxResolutionInMP * 1e3 * 1e3;
          var offset = 0, length = data.length;
          function readUint16() {
            var value = data[offset] << 8 | data[offset + 1];
            offset += 2;
            return value;
          }
          function readDataBlock() {
            var length2 = readUint16();
            var array = data.subarray(offset, offset + length2 - 2);
            offset += array.length;
            return array;
          }
          function prepareComponents(frame2) {
            var maxH2 = 1, maxV2 = 1;
            var component2, componentId2;
            for (componentId2 in frame2.components) {
              if (frame2.components.hasOwnProperty(componentId2)) {
                component2 = frame2.components[componentId2];
                if (maxH2 < component2.h) maxH2 = component2.h;
                if (maxV2 < component2.v) maxV2 = component2.v;
              }
            }
            var mcusPerLine = Math.ceil(frame2.samplesPerLine / 8 / maxH2);
            var mcusPerColumn = Math.ceil(frame2.scanLines / 8 / maxV2);
            for (componentId2 in frame2.components) {
              if (frame2.components.hasOwnProperty(componentId2)) {
                component2 = frame2.components[componentId2];
                var blocksPerLine = Math.ceil(Math.ceil(frame2.samplesPerLine / 8) * component2.h / maxH2);
                var blocksPerColumn = Math.ceil(Math.ceil(frame2.scanLines / 8) * component2.v / maxV2);
                var blocksPerLineForMcu = mcusPerLine * component2.h;
                var blocksPerColumnForMcu = mcusPerColumn * component2.v;
                var blocksToAllocate = blocksPerColumnForMcu * blocksPerLineForMcu;
                var blocks = [];
                requestMemoryAllocation(blocksToAllocate * 256);
                for (var i2 = 0; i2 < blocksPerColumnForMcu; i2++) {
                  var row = [];
                  for (var j2 = 0; j2 < blocksPerLineForMcu; j2++)
                    row.push(new Int32Array(64));
                  blocks.push(row);
                }
                component2.blocksPerLine = blocksPerLine;
                component2.blocksPerColumn = blocksPerColumn;
                component2.blocks = blocks;
              }
            }
            frame2.maxH = maxH2;
            frame2.maxV = maxV2;
            frame2.mcusPerLine = mcusPerLine;
            frame2.mcusPerColumn = mcusPerColumn;
          }
          var jfif = null;
          var adobe = null;
          var pixels = null;
          var frame, resetInterval;
          var quantizationTables = [], frames = [];
          var huffmanTablesAC = [], huffmanTablesDC = [];
          var fileMarker = readUint16();
          var malformedDataOffset = -1;
          this.comments = [];
          if (fileMarker != 65496) {
            throw new Error("SOI not found");
          }
          fileMarker = readUint16();
          while (fileMarker != 65497) {
            var i, j, l;
            switch (fileMarker) {
              case 65280:
                break;
              case 65504:
              // APP0 (Application Specific)
              case 65505:
              // APP1
              case 65506:
              // APP2
              case 65507:
              // APP3
              case 65508:
              // APP4
              case 65509:
              // APP5
              case 65510:
              // APP6
              case 65511:
              // APP7
              case 65512:
              // APP8
              case 65513:
              // APP9
              case 65514:
              // APP10
              case 65515:
              // APP11
              case 65516:
              // APP12
              case 65517:
              // APP13
              case 65518:
              // APP14
              case 65519:
              // APP15
              case 65534:
                var appData = readDataBlock();
                if (fileMarker === 65534) {
                  var comment = String.fromCharCode.apply(null, appData);
                  this.comments.push(comment);
                }
                if (fileMarker === 65504) {
                  if (appData[0] === 74 && appData[1] === 70 && appData[2] === 73 && appData[3] === 70 && appData[4] === 0) {
                    jfif = {
                      version: { major: appData[5], minor: appData[6] },
                      densityUnits: appData[7],
                      xDensity: appData[8] << 8 | appData[9],
                      yDensity: appData[10] << 8 | appData[11],
                      thumbWidth: appData[12],
                      thumbHeight: appData[13],
                      thumbData: appData.subarray(14, 14 + 3 * appData[12] * appData[13])
                    };
                  }
                }
                if (fileMarker === 65505) {
                  if (appData[0] === 69 && appData[1] === 120 && appData[2] === 105 && appData[3] === 102 && appData[4] === 0) {
                    this.exifBuffer = appData.subarray(5, appData.length);
                  }
                }
                if (fileMarker === 65518) {
                  if (appData[0] === 65 && appData[1] === 100 && appData[2] === 111 && appData[3] === 98 && appData[4] === 101 && appData[5] === 0) {
                    adobe = {
                      version: appData[6],
                      flags0: appData[7] << 8 | appData[8],
                      flags1: appData[9] << 8 | appData[10],
                      transformCode: appData[11]
                    };
                  }
                }
                break;
              case 65499:
                var quantizationTablesLength = readUint16();
                var quantizationTablesEnd = quantizationTablesLength + offset - 2;
                while (offset < quantizationTablesEnd) {
                  var quantizationTableSpec = data[offset++];
                  requestMemoryAllocation(64 * 4);
                  var tableData = new Int32Array(64);
                  if (quantizationTableSpec >> 4 === 0) {
                    for (j = 0; j < 64; j++) {
                      var z = dctZigZag[j];
                      tableData[z] = data[offset++];
                    }
                  } else if (quantizationTableSpec >> 4 === 1) {
                    for (j = 0; j < 64; j++) {
                      var z = dctZigZag[j];
                      tableData[z] = readUint16();
                    }
                  } else
                    throw new Error("DQT: invalid table spec");
                  quantizationTables[quantizationTableSpec & 15] = tableData;
                }
                break;
              case 65472:
              // SOF0 (Start of Frame, Baseline DCT)
              case 65473:
              // SOF1 (Start of Frame, Extended DCT)
              case 65474:
                readUint16();
                frame = {};
                frame.extended = fileMarker === 65473;
                frame.progressive = fileMarker === 65474;
                frame.precision = data[offset++];
                frame.scanLines = readUint16();
                frame.samplesPerLine = readUint16();
                frame.components = {};
                frame.componentsOrder = [];
                var pixelsInFrame = frame.scanLines * frame.samplesPerLine;
                if (pixelsInFrame > maxResolutionInPixels) {
                  var exceededAmount = Math.ceil((pixelsInFrame - maxResolutionInPixels) / 1e6);
                  throw new Error(`maxResolutionInMP limit exceeded by ${exceededAmount}MP`);
                }
                var componentsCount = data[offset++], componentId;
                var maxH = 0, maxV = 0;
                for (i = 0; i < componentsCount; i++) {
                  componentId = data[offset];
                  var h = data[offset + 1] >> 4;
                  var v = data[offset + 1] & 15;
                  var qId = data[offset + 2];
                  if (h <= 0 || v <= 0) {
                    throw new Error("Invalid sampling factor, expected values above 0");
                  }
                  frame.componentsOrder.push(componentId);
                  frame.components[componentId] = {
                    h,
                    v,
                    quantizationIdx: qId
                  };
                  offset += 3;
                }
                prepareComponents(frame);
                frames.push(frame);
                break;
              case 65476:
                var huffmanLength = readUint16();
                for (i = 2; i < huffmanLength; ) {
                  var huffmanTableSpec = data[offset++];
                  var codeLengths = new Uint8Array(16);
                  var codeLengthSum = 0;
                  for (j = 0; j < 16; j++, offset++) {
                    codeLengthSum += codeLengths[j] = data[offset];
                  }
                  requestMemoryAllocation(16 + codeLengthSum);
                  var huffmanValues = new Uint8Array(codeLengthSum);
                  for (j = 0; j < codeLengthSum; j++, offset++)
                    huffmanValues[j] = data[offset];
                  i += 17 + codeLengthSum;
                  (huffmanTableSpec >> 4 === 0 ? huffmanTablesDC : huffmanTablesAC)[huffmanTableSpec & 15] = buildHuffmanTable(codeLengths, huffmanValues);
                }
                break;
              case 65501:
                readUint16();
                resetInterval = readUint16();
                break;
              case 65500:
                readUint16();
                readUint16();
                break;
              case 65498:
                var scanLength = readUint16();
                var selectorsCount = data[offset++];
                var components = [], component;
                for (i = 0; i < selectorsCount; i++) {
                  component = frame.components[data[offset++]];
                  var tableSpec = data[offset++];
                  component.huffmanTableDC = huffmanTablesDC[tableSpec >> 4];
                  component.huffmanTableAC = huffmanTablesAC[tableSpec & 15];
                  components.push(component);
                }
                var spectralStart = data[offset++];
                var spectralEnd = data[offset++];
                var successiveApproximation = data[offset++];
                var processed = decodeScan(
                  data,
                  offset,
                  frame,
                  components,
                  resetInterval,
                  spectralStart,
                  spectralEnd,
                  successiveApproximation >> 4,
                  successiveApproximation & 15,
                  this.opts
                );
                offset += processed;
                break;
              case 65535:
                if (data[offset] !== 255) {
                  offset--;
                }
                break;
              default:
                if (data[offset - 3] == 255 && data[offset - 2] >= 192 && data[offset - 2] <= 254) {
                  offset -= 3;
                  break;
                } else if (fileMarker === 224 || fileMarker == 225) {
                  if (malformedDataOffset !== -1) {
                    throw new Error(`first unknown JPEG marker at offset ${malformedDataOffset.toString(16)}, second unknown JPEG marker ${fileMarker.toString(16)} at offset ${(offset - 1).toString(16)}`);
                  }
                  malformedDataOffset = offset - 1;
                  const nextOffset = readUint16();
                  if (data[offset + nextOffset - 2] === 255) {
                    offset += nextOffset - 2;
                    break;
                  }
                }
                throw new Error("unknown JPEG marker " + fileMarker.toString(16));
            }
            fileMarker = readUint16();
          }
          if (frames.length != 1)
            throw new Error("only single frame JPEGs supported");
          for (var i = 0; i < frames.length; i++) {
            var cp = frames[i].components;
            for (var j in cp) {
              cp[j].quantizationTable = quantizationTables[cp[j].quantizationIdx];
              delete cp[j].quantizationIdx;
            }
          }
          this.width = frame.samplesPerLine;
          this.height = frame.scanLines;
          this.jfif = jfif;
          this.adobe = adobe;
          this.components = [];
          for (var i = 0; i < frame.componentsOrder.length; i++) {
            var component = frame.components[frame.componentsOrder[i]];
            this.components.push({
              lines: buildComponentData(frame, component),
              scaleX: component.h / frame.maxH,
              scaleY: component.v / frame.maxV
            });
          }
        },
        getData: function getData(width, height) {
          var scaleX = this.width / width, scaleY = this.height / height;
          var component1, component2, component3, component4;
          var component1Line, component2Line, component3Line, component4Line;
          var x, y;
          var offset = 0;
          var Y, Cb, Cr, K, C, M, Ye, R, G, B;
          var colorTransform;
          var dataLength = width * height * this.components.length;
          requestMemoryAllocation(dataLength);
          var data = new Uint8Array(dataLength);
          switch (this.components.length) {
            case 1:
              component1 = this.components[0];
              for (y = 0; y < height; y++) {
                component1Line = component1.lines[0 | y * component1.scaleY * scaleY];
                for (x = 0; x < width; x++) {
                  Y = component1Line[0 | x * component1.scaleX * scaleX];
                  data[offset++] = Y;
                }
              }
              break;
            case 2:
              component1 = this.components[0];
              component2 = this.components[1];
              for (y = 0; y < height; y++) {
                component1Line = component1.lines[0 | y * component1.scaleY * scaleY];
                component2Line = component2.lines[0 | y * component2.scaleY * scaleY];
                for (x = 0; x < width; x++) {
                  Y = component1Line[0 | x * component1.scaleX * scaleX];
                  data[offset++] = Y;
                  Y = component2Line[0 | x * component2.scaleX * scaleX];
                  data[offset++] = Y;
                }
              }
              break;
            case 3:
              colorTransform = true;
              if (this.adobe && this.adobe.transformCode)
                colorTransform = true;
              else if (typeof this.opts.colorTransform !== "undefined")
                colorTransform = !!this.opts.colorTransform;
              component1 = this.components[0];
              component2 = this.components[1];
              component3 = this.components[2];
              for (y = 0; y < height; y++) {
                component1Line = component1.lines[0 | y * component1.scaleY * scaleY];
                component2Line = component2.lines[0 | y * component2.scaleY * scaleY];
                component3Line = component3.lines[0 | y * component3.scaleY * scaleY];
                for (x = 0; x < width; x++) {
                  if (!colorTransform) {
                    R = component1Line[0 | x * component1.scaleX * scaleX];
                    G = component2Line[0 | x * component2.scaleX * scaleX];
                    B = component3Line[0 | x * component3.scaleX * scaleX];
                  } else {
                    Y = component1Line[0 | x * component1.scaleX * scaleX];
                    Cb = component2Line[0 | x * component2.scaleX * scaleX];
                    Cr = component3Line[0 | x * component3.scaleX * scaleX];
                    R = clampTo8bit(Y + 1.402 * (Cr - 128));
                    G = clampTo8bit(Y - 0.3441363 * (Cb - 128) - 0.71413636 * (Cr - 128));
                    B = clampTo8bit(Y + 1.772 * (Cb - 128));
                  }
                  data[offset++] = R;
                  data[offset++] = G;
                  data[offset++] = B;
                }
              }
              break;
            case 4:
              if (!this.adobe)
                throw new Error("Unsupported color mode (4 components)");
              colorTransform = false;
              if (this.adobe && this.adobe.transformCode)
                colorTransform = true;
              else if (typeof this.opts.colorTransform !== "undefined")
                colorTransform = !!this.opts.colorTransform;
              component1 = this.components[0];
              component2 = this.components[1];
              component3 = this.components[2];
              component4 = this.components[3];
              for (y = 0; y < height; y++) {
                component1Line = component1.lines[0 | y * component1.scaleY * scaleY];
                component2Line = component2.lines[0 | y * component2.scaleY * scaleY];
                component3Line = component3.lines[0 | y * component3.scaleY * scaleY];
                component4Line = component4.lines[0 | y * component4.scaleY * scaleY];
                for (x = 0; x < width; x++) {
                  if (!colorTransform) {
                    C = component1Line[0 | x * component1.scaleX * scaleX];
                    M = component2Line[0 | x * component2.scaleX * scaleX];
                    Ye = component3Line[0 | x * component3.scaleX * scaleX];
                    K = component4Line[0 | x * component4.scaleX * scaleX];
                  } else {
                    Y = component1Line[0 | x * component1.scaleX * scaleX];
                    Cb = component2Line[0 | x * component2.scaleX * scaleX];
                    Cr = component3Line[0 | x * component3.scaleX * scaleX];
                    K = component4Line[0 | x * component4.scaleX * scaleX];
                    C = 255 - clampTo8bit(Y + 1.402 * (Cr - 128));
                    M = 255 - clampTo8bit(Y - 0.3441363 * (Cb - 128) - 0.71413636 * (Cr - 128));
                    Ye = 255 - clampTo8bit(Y + 1.772 * (Cb - 128));
                  }
                  data[offset++] = 255 - C;
                  data[offset++] = 255 - M;
                  data[offset++] = 255 - Ye;
                  data[offset++] = 255 - K;
                }
              }
              break;
            default:
              throw new Error("Unsupported color mode");
          }
          return data;
        },
        copyToImageData: function copyToImageData(imageData, formatAsRGBA) {
          var width = imageData.width, height = imageData.height;
          var imageDataArray = imageData.data;
          var data = this.getData(width, height);
          var i = 0, j = 0, x, y;
          var Y, K, C, M, R, G, B;
          switch (this.components.length) {
            case 1:
              for (y = 0; y < height; y++) {
                for (x = 0; x < width; x++) {
                  Y = data[i++];
                  imageDataArray[j++] = Y;
                  imageDataArray[j++] = Y;
                  imageDataArray[j++] = Y;
                  if (formatAsRGBA) {
                    imageDataArray[j++] = 255;
                  }
                }
              }
              break;
            case 3:
              for (y = 0; y < height; y++) {
                for (x = 0; x < width; x++) {
                  R = data[i++];
                  G = data[i++];
                  B = data[i++];
                  imageDataArray[j++] = R;
                  imageDataArray[j++] = G;
                  imageDataArray[j++] = B;
                  if (formatAsRGBA) {
                    imageDataArray[j++] = 255;
                  }
                }
              }
              break;
            case 4:
              for (y = 0; y < height; y++) {
                for (x = 0; x < width; x++) {
                  C = data[i++];
                  M = data[i++];
                  Y = data[i++];
                  K = data[i++];
                  R = 255 - clampTo8bit(C * (1 - K / 255) + K);
                  G = 255 - clampTo8bit(M * (1 - K / 255) + K);
                  B = 255 - clampTo8bit(Y * (1 - K / 255) + K);
                  imageDataArray[j++] = R;
                  imageDataArray[j++] = G;
                  imageDataArray[j++] = B;
                  if (formatAsRGBA) {
                    imageDataArray[j++] = 255;
                  }
                }
              }
              break;
            default:
              throw new Error("Unsupported color mode");
          }
        }
      };
      var totalBytesAllocated = 0;
      var maxMemoryUsageBytes = 0;
      function requestMemoryAllocation(increaseAmount = 0) {
        var totalMemoryImpactBytes = totalBytesAllocated + increaseAmount;
        if (totalMemoryImpactBytes > maxMemoryUsageBytes) {
          var exceededAmount = Math.ceil((totalMemoryImpactBytes - maxMemoryUsageBytes) / 1024 / 1024);
          throw new Error(`maxMemoryUsageInMB limit exceeded by at least ${exceededAmount}MB`);
        }
        totalBytesAllocated = totalMemoryImpactBytes;
      }
      constructor.resetMaxMemoryUsage = function(maxMemoryUsageBytes_) {
        totalBytesAllocated = 0;
        maxMemoryUsageBytes = maxMemoryUsageBytes_;
      };
      constructor.getBytesAllocated = function() {
        return totalBytesAllocated;
      };
      constructor.requestMemoryAllocation = requestMemoryAllocation;
      return constructor;
    })();
    if (typeof module !== "undefined") {
      module.exports = decode;
    } else if (typeof window !== "undefined") {
      window["jpeg-js"] = window["jpeg-js"] || {};
      window["jpeg-js"].decode = decode;
    }
    function decode(jpegData, userOpts = {}) {
      var defaultOpts = {
        // "undefined" means "Choose whether to transform colors based on the image’s color model."
        colorTransform: void 0,
        useTArray: false,
        formatAsRGBA: true,
        tolerantDecoding: true,
        maxResolutionInMP: 100,
        // Don't decode more than 100 megapixels
        maxMemoryUsageInMB: 512
        // Don't decode if memory footprint is more than 512MB
      };
      var opts = { ...defaultOpts, ...userOpts };
      var arr = new Uint8Array(jpegData);
      var decoder = new JpegImage();
      decoder.opts = opts;
      JpegImage.resetMaxMemoryUsage(opts.maxMemoryUsageInMB * 1024 * 1024);
      decoder.parse(arr);
      var channels = opts.formatAsRGBA ? 4 : 3;
      var bytesNeeded = decoder.width * decoder.height * channels;
      try {
        JpegImage.requestMemoryAllocation(bytesNeeded);
        var image = {
          width: decoder.width,
          height: decoder.height,
          exifBuffer: decoder.exifBuffer,
          data: opts.useTArray ? new Uint8Array(bytesNeeded) : Buffer.alloc(bytesNeeded)
        };
        if (decoder.comments.length > 0) {
          image["comments"] = decoder.comments;
        }
      } catch (err) {
        if (err instanceof RangeError) {
          throw new Error("Could not allocate enough memory for the image. Required: " + bytesNeeded);
        }
        if (err instanceof ReferenceError) {
          if (err.message === "Buffer is not defined") {
            throw new Error("Buffer is not globally defined in this environment. Consider setting useTArray to true");
          }
        }
        throw err;
      }
      decoder.copyToImageData(image, opts.formatAsRGBA);
      return image;
    }
  }
});

// node_modules/jpeg-js/index.js
var require_jpeg_js = __commonJS({
  "node_modules/jpeg-js/index.js"(exports, module) {
    var encode = require_encoder();
    var decode = require_decoder();
    module.exports = {
      encode,
      decode
    };
  }
});

// node_modules/pngjs/lib/chunkstream.js
var require_chunkstream = __commonJS({
  "node_modules/pngjs/lib/chunkstream.js"(exports, module) {
    "use strict";
    var util = __require("util");
    var Stream = __require("stream");
    var ChunkStream = module.exports = function() {
      Stream.call(this);
      this._buffers = [];
      this._buffered = 0;
      this._reads = [];
      this._paused = false;
      this._encoding = "utf8";
      this.writable = true;
    };
    util.inherits(ChunkStream, Stream);
    ChunkStream.prototype.read = function(length, callback) {
      this._reads.push({
        length: Math.abs(length),
        // if length < 0 then at most this length
        allowLess: length < 0,
        func: callback
      });
      process.nextTick(
        function() {
          this._process();
          if (this._paused && this._reads && this._reads.length > 0) {
            this._paused = false;
            this.emit("drain");
          }
        }.bind(this)
      );
    };
    ChunkStream.prototype.write = function(data, encoding) {
      if (!this.writable) {
        this.emit("error", new Error("Stream not writable"));
        return false;
      }
      let dataBuffer;
      if (Buffer.isBuffer(data)) {
        dataBuffer = data;
      } else {
        dataBuffer = Buffer.from(data, encoding || this._encoding);
      }
      this._buffers.push(dataBuffer);
      this._buffered += dataBuffer.length;
      this._process();
      if (this._reads && this._reads.length === 0) {
        this._paused = true;
      }
      return this.writable && !this._paused;
    };
    ChunkStream.prototype.end = function(data, encoding) {
      if (data) {
        this.write(data, encoding);
      }
      this.writable = false;
      if (!this._buffers) {
        return;
      }
      if (this._buffers.length === 0) {
        this._end();
      } else {
        this._buffers.push(null);
        this._process();
      }
    };
    ChunkStream.prototype.destroySoon = ChunkStream.prototype.end;
    ChunkStream.prototype._end = function() {
      if (this._reads.length > 0) {
        this.emit("error", new Error("Unexpected end of input"));
      }
      this.destroy();
    };
    ChunkStream.prototype.destroy = function() {
      if (!this._buffers) {
        return;
      }
      this.writable = false;
      this._reads = null;
      this._buffers = null;
      this.emit("close");
    };
    ChunkStream.prototype._processReadAllowingLess = function(read) {
      this._reads.shift();
      let smallerBuf = this._buffers[0];
      if (smallerBuf.length > read.length) {
        this._buffered -= read.length;
        this._buffers[0] = smallerBuf.slice(read.length);
        read.func.call(this, smallerBuf.slice(0, read.length));
      } else {
        this._buffered -= smallerBuf.length;
        this._buffers.shift();
        read.func.call(this, smallerBuf);
      }
    };
    ChunkStream.prototype._processRead = function(read) {
      this._reads.shift();
      let pos = 0;
      let count = 0;
      let data = Buffer.alloc(read.length);
      while (pos < read.length) {
        let buf = this._buffers[count++];
        let len = Math.min(buf.length, read.length - pos);
        buf.copy(data, pos, 0, len);
        pos += len;
        if (len !== buf.length) {
          this._buffers[--count] = buf.slice(len);
        }
      }
      if (count > 0) {
        this._buffers.splice(0, count);
      }
      this._buffered -= read.length;
      read.func.call(this, data);
    };
    ChunkStream.prototype._process = function() {
      try {
        while (this._buffered > 0 && this._reads && this._reads.length > 0) {
          let read = this._reads[0];
          if (read.allowLess) {
            this._processReadAllowingLess(read);
          } else if (this._buffered >= read.length) {
            this._processRead(read);
          } else {
            break;
          }
        }
        if (this._buffers && !this.writable) {
          this._end();
        }
      } catch (ex) {
        this.emit("error", ex);
      }
    };
  }
});

// node_modules/pngjs/lib/interlace.js
var require_interlace = __commonJS({
  "node_modules/pngjs/lib/interlace.js"(exports) {
    "use strict";
    var imagePasses = [
      {
        // pass 1 - 1px
        x: [0],
        y: [0]
      },
      {
        // pass 2 - 1px
        x: [4],
        y: [0]
      },
      {
        // pass 3 - 2px
        x: [0, 4],
        y: [4]
      },
      {
        // pass 4 - 4px
        x: [2, 6],
        y: [0, 4]
      },
      {
        // pass 5 - 8px
        x: [0, 2, 4, 6],
        y: [2, 6]
      },
      {
        // pass 6 - 16px
        x: [1, 3, 5, 7],
        y: [0, 2, 4, 6]
      },
      {
        // pass 7 - 32px
        x: [0, 1, 2, 3, 4, 5, 6, 7],
        y: [1, 3, 5, 7]
      }
    ];
    exports.getImagePasses = function(width, height) {
      let images = [];
      let xLeftOver = width % 8;
      let yLeftOver = height % 8;
      let xRepeats = (width - xLeftOver) / 8;
      let yRepeats = (height - yLeftOver) / 8;
      for (let i = 0; i < imagePasses.length; i++) {
        let pass = imagePasses[i];
        let passWidth = xRepeats * pass.x.length;
        let passHeight = yRepeats * pass.y.length;
        for (let j = 0; j < pass.x.length; j++) {
          if (pass.x[j] < xLeftOver) {
            passWidth++;
          } else {
            break;
          }
        }
        for (let j = 0; j < pass.y.length; j++) {
          if (pass.y[j] < yLeftOver) {
            passHeight++;
          } else {
            break;
          }
        }
        if (passWidth > 0 && passHeight > 0) {
          images.push({ width: passWidth, height: passHeight, index: i });
        }
      }
      return images;
    };
    exports.getInterlaceIterator = function(width) {
      return function(x, y, pass) {
        let outerXLeftOver = x % imagePasses[pass].x.length;
        let outerX = (x - outerXLeftOver) / imagePasses[pass].x.length * 8 + imagePasses[pass].x[outerXLeftOver];
        let outerYLeftOver = y % imagePasses[pass].y.length;
        let outerY = (y - outerYLeftOver) / imagePasses[pass].y.length * 8 + imagePasses[pass].y[outerYLeftOver];
        return outerX * 4 + outerY * width * 4;
      };
    };
  }
});

// node_modules/pngjs/lib/paeth-predictor.js
var require_paeth_predictor = __commonJS({
  "node_modules/pngjs/lib/paeth-predictor.js"(exports, module) {
    "use strict";
    module.exports = function paethPredictor(left, above, upLeft) {
      let paeth = left + above - upLeft;
      let pLeft = Math.abs(paeth - left);
      let pAbove = Math.abs(paeth - above);
      let pUpLeft = Math.abs(paeth - upLeft);
      if (pLeft <= pAbove && pLeft <= pUpLeft) {
        return left;
      }
      if (pAbove <= pUpLeft) {
        return above;
      }
      return upLeft;
    };
  }
});

// node_modules/pngjs/lib/filter-parse.js
var require_filter_parse = __commonJS({
  "node_modules/pngjs/lib/filter-parse.js"(exports, module) {
    "use strict";
    var interlaceUtils = require_interlace();
    var paethPredictor = require_paeth_predictor();
    function getByteWidth(width, bpp, depth) {
      let byteWidth = width * bpp;
      if (depth !== 8) {
        byteWidth = Math.ceil(byteWidth / (8 / depth));
      }
      return byteWidth;
    }
    var Filter = module.exports = function(bitmapInfo, dependencies) {
      let width = bitmapInfo.width;
      let height = bitmapInfo.height;
      let interlace = bitmapInfo.interlace;
      let bpp = bitmapInfo.bpp;
      let depth = bitmapInfo.depth;
      this.read = dependencies.read;
      this.write = dependencies.write;
      this.complete = dependencies.complete;
      this._imageIndex = 0;
      this._images = [];
      if (interlace) {
        let passes = interlaceUtils.getImagePasses(width, height);
        for (let i = 0; i < passes.length; i++) {
          this._images.push({
            byteWidth: getByteWidth(passes[i].width, bpp, depth),
            height: passes[i].height,
            lineIndex: 0
          });
        }
      } else {
        this._images.push({
          byteWidth: getByteWidth(width, bpp, depth),
          height,
          lineIndex: 0
        });
      }
      if (depth === 8) {
        this._xComparison = bpp;
      } else if (depth === 16) {
        this._xComparison = bpp * 2;
      } else {
        this._xComparison = 1;
      }
    };
    Filter.prototype.start = function() {
      this.read(
        this._images[this._imageIndex].byteWidth + 1,
        this._reverseFilterLine.bind(this)
      );
    };
    Filter.prototype._unFilterType1 = function(rawData, unfilteredLine, byteWidth) {
      let xComparison = this._xComparison;
      let xBiggerThan = xComparison - 1;
      for (let x = 0; x < byteWidth; x++) {
        let rawByte = rawData[1 + x];
        let f1Left = x > xBiggerThan ? unfilteredLine[x - xComparison] : 0;
        unfilteredLine[x] = rawByte + f1Left;
      }
    };
    Filter.prototype._unFilterType2 = function(rawData, unfilteredLine, byteWidth) {
      let lastLine = this._lastLine;
      for (let x = 0; x < byteWidth; x++) {
        let rawByte = rawData[1 + x];
        let f2Up = lastLine ? lastLine[x] : 0;
        unfilteredLine[x] = rawByte + f2Up;
      }
    };
    Filter.prototype._unFilterType3 = function(rawData, unfilteredLine, byteWidth) {
      let xComparison = this._xComparison;
      let xBiggerThan = xComparison - 1;
      let lastLine = this._lastLine;
      for (let x = 0; x < byteWidth; x++) {
        let rawByte = rawData[1 + x];
        let f3Up = lastLine ? lastLine[x] : 0;
        let f3Left = x > xBiggerThan ? unfilteredLine[x - xComparison] : 0;
        let f3Add = Math.floor((f3Left + f3Up) / 2);
        unfilteredLine[x] = rawByte + f3Add;
      }
    };
    Filter.prototype._unFilterType4 = function(rawData, unfilteredLine, byteWidth) {
      let xComparison = this._xComparison;
      let xBiggerThan = xComparison - 1;
      let lastLine = this._lastLine;
      for (let x = 0; x < byteWidth; x++) {
        let rawByte = rawData[1 + x];
        let f4Up = lastLine ? lastLine[x] : 0;
        let f4Left = x > xBiggerThan ? unfilteredLine[x - xComparison] : 0;
        let f4UpLeft = x > xBiggerThan && lastLine ? lastLine[x - xComparison] : 0;
        let f4Add = paethPredictor(f4Left, f4Up, f4UpLeft);
        unfilteredLine[x] = rawByte + f4Add;
      }
    };
    Filter.prototype._reverseFilterLine = function(rawData) {
      let filter = rawData[0];
      let unfilteredLine;
      let currentImage = this._images[this._imageIndex];
      let byteWidth = currentImage.byteWidth;
      if (filter === 0) {
        unfilteredLine = rawData.slice(1, byteWidth + 1);
      } else {
        unfilteredLine = Buffer.alloc(byteWidth);
        switch (filter) {
          case 1:
            this._unFilterType1(rawData, unfilteredLine, byteWidth);
            break;
          case 2:
            this._unFilterType2(rawData, unfilteredLine, byteWidth);
            break;
          case 3:
            this._unFilterType3(rawData, unfilteredLine, byteWidth);
            break;
          case 4:
            this._unFilterType4(rawData, unfilteredLine, byteWidth);
            break;
          default:
            throw new Error("Unrecognised filter type - " + filter);
        }
      }
      this.write(unfilteredLine);
      currentImage.lineIndex++;
      if (currentImage.lineIndex >= currentImage.height) {
        this._lastLine = null;
        this._imageIndex++;
        currentImage = this._images[this._imageIndex];
      } else {
        this._lastLine = unfilteredLine;
      }
      if (currentImage) {
        this.read(currentImage.byteWidth + 1, this._reverseFilterLine.bind(this));
      } else {
        this._lastLine = null;
        this.complete();
      }
    };
  }
});

// node_modules/pngjs/lib/filter-parse-async.js
var require_filter_parse_async = __commonJS({
  "node_modules/pngjs/lib/filter-parse-async.js"(exports, module) {
    "use strict";
    var util = __require("util");
    var ChunkStream = require_chunkstream();
    var Filter = require_filter_parse();
    var FilterAsync = module.exports = function(bitmapInfo) {
      ChunkStream.call(this);
      let buffers = [];
      let that = this;
      this._filter = new Filter(bitmapInfo, {
        read: this.read.bind(this),
        write: function(buffer) {
          buffers.push(buffer);
        },
        complete: function() {
          that.emit("complete", Buffer.concat(buffers));
        }
      });
      this._filter.start();
    };
    util.inherits(FilterAsync, ChunkStream);
  }
});

// node_modules/pngjs/lib/constants.js
var require_constants = __commonJS({
  "node_modules/pngjs/lib/constants.js"(exports, module) {
    "use strict";
    module.exports = {
      PNG_SIGNATURE: [137, 80, 78, 71, 13, 10, 26, 10],
      TYPE_IHDR: 1229472850,
      TYPE_IEND: 1229278788,
      TYPE_IDAT: 1229209940,
      TYPE_PLTE: 1347179589,
      TYPE_tRNS: 1951551059,
      // eslint-disable-line camelcase
      TYPE_gAMA: 1732332865,
      // eslint-disable-line camelcase
      // color-type bits
      COLORTYPE_GRAYSCALE: 0,
      COLORTYPE_PALETTE: 1,
      COLORTYPE_COLOR: 2,
      COLORTYPE_ALPHA: 4,
      // e.g. grayscale and alpha
      // color-type combinations
      COLORTYPE_PALETTE_COLOR: 3,
      COLORTYPE_COLOR_ALPHA: 6,
      COLORTYPE_TO_BPP_MAP: {
        0: 1,
        2: 3,
        3: 1,
        4: 2,
        6: 4
      },
      GAMMA_DIVISION: 1e5
    };
  }
});

// node_modules/pngjs/lib/crc.js
var require_crc = __commonJS({
  "node_modules/pngjs/lib/crc.js"(exports, module) {
    "use strict";
    var crcTable = [];
    (function() {
      for (let i = 0; i < 256; i++) {
        let currentCrc = i;
        for (let j = 0; j < 8; j++) {
          if (currentCrc & 1) {
            currentCrc = 3988292384 ^ currentCrc >>> 1;
          } else {
            currentCrc = currentCrc >>> 1;
          }
        }
        crcTable[i] = currentCrc;
      }
    })();
    var CrcCalculator = module.exports = function() {
      this._crc = -1;
    };
    CrcCalculator.prototype.write = function(data) {
      for (let i = 0; i < data.length; i++) {
        this._crc = crcTable[(this._crc ^ data[i]) & 255] ^ this._crc >>> 8;
      }
      return true;
    };
    CrcCalculator.prototype.crc32 = function() {
      return this._crc ^ -1;
    };
    CrcCalculator.crc32 = function(buf) {
      let crc = -1;
      for (let i = 0; i < buf.length; i++) {
        crc = crcTable[(crc ^ buf[i]) & 255] ^ crc >>> 8;
      }
      return crc ^ -1;
    };
  }
});

// node_modules/pngjs/lib/parser.js
var require_parser = __commonJS({
  "node_modules/pngjs/lib/parser.js"(exports, module) {
    "use strict";
    var constants = require_constants();
    var CrcCalculator = require_crc();
    var Parser = module.exports = function(options, dependencies) {
      this._options = options;
      options.checkCRC = options.checkCRC !== false;
      this._hasIHDR = false;
      this._hasIEND = false;
      this._emittedHeadersFinished = false;
      this._palette = [];
      this._colorType = 0;
      this._chunks = {};
      this._chunks[constants.TYPE_IHDR] = this._handleIHDR.bind(this);
      this._chunks[constants.TYPE_IEND] = this._handleIEND.bind(this);
      this._chunks[constants.TYPE_IDAT] = this._handleIDAT.bind(this);
      this._chunks[constants.TYPE_PLTE] = this._handlePLTE.bind(this);
      this._chunks[constants.TYPE_tRNS] = this._handleTRNS.bind(this);
      this._chunks[constants.TYPE_gAMA] = this._handleGAMA.bind(this);
      this.read = dependencies.read;
      this.error = dependencies.error;
      this.metadata = dependencies.metadata;
      this.gamma = dependencies.gamma;
      this.transColor = dependencies.transColor;
      this.palette = dependencies.palette;
      this.parsed = dependencies.parsed;
      this.inflateData = dependencies.inflateData;
      this.finished = dependencies.finished;
      this.simpleTransparency = dependencies.simpleTransparency;
      this.headersFinished = dependencies.headersFinished || function() {
      };
    };
    Parser.prototype.start = function() {
      this.read(constants.PNG_SIGNATURE.length, this._parseSignature.bind(this));
    };
    Parser.prototype._parseSignature = function(data) {
      let signature = constants.PNG_SIGNATURE;
      for (let i = 0; i < signature.length; i++) {
        if (data[i] !== signature[i]) {
          this.error(new Error("Invalid file signature"));
          return;
        }
      }
      this.read(8, this._parseChunkBegin.bind(this));
    };
    Parser.prototype._parseChunkBegin = function(data) {
      let length = data.readUInt32BE(0);
      let type = data.readUInt32BE(4);
      let name = "";
      for (let i = 4; i < 8; i++) {
        name += String.fromCharCode(data[i]);
      }
      let ancillary = Boolean(data[4] & 32);
      if (!this._hasIHDR && type !== constants.TYPE_IHDR) {
        this.error(new Error("Expected IHDR on beggining"));
        return;
      }
      this._crc = new CrcCalculator();
      this._crc.write(Buffer.from(name));
      if (this._chunks[type]) {
        return this._chunks[type](length);
      }
      if (!ancillary) {
        this.error(new Error("Unsupported critical chunk type " + name));
        return;
      }
      this.read(length + 4, this._skipChunk.bind(this));
    };
    Parser.prototype._skipChunk = function() {
      this.read(8, this._parseChunkBegin.bind(this));
    };
    Parser.prototype._handleChunkEnd = function() {
      this.read(4, this._parseChunkEnd.bind(this));
    };
    Parser.prototype._parseChunkEnd = function(data) {
      let fileCrc = data.readInt32BE(0);
      let calcCrc = this._crc.crc32();
      if (this._options.checkCRC && calcCrc !== fileCrc) {
        this.error(new Error("Crc error - " + fileCrc + " - " + calcCrc));
        return;
      }
      if (!this._hasIEND) {
        this.read(8, this._parseChunkBegin.bind(this));
      }
    };
    Parser.prototype._handleIHDR = function(length) {
      this.read(length, this._parseIHDR.bind(this));
    };
    Parser.prototype._parseIHDR = function(data) {
      this._crc.write(data);
      let width = data.readUInt32BE(0);
      let height = data.readUInt32BE(4);
      let depth = data[8];
      let colorType = data[9];
      let compr = data[10];
      let filter = data[11];
      let interlace = data[12];
      if (depth !== 8 && depth !== 4 && depth !== 2 && depth !== 1 && depth !== 16) {
        this.error(new Error("Unsupported bit depth " + depth));
        return;
      }
      if (!(colorType in constants.COLORTYPE_TO_BPP_MAP)) {
        this.error(new Error("Unsupported color type"));
        return;
      }
      if (compr !== 0) {
        this.error(new Error("Unsupported compression method"));
        return;
      }
      if (filter !== 0) {
        this.error(new Error("Unsupported filter method"));
        return;
      }
      if (interlace !== 0 && interlace !== 1) {
        this.error(new Error("Unsupported interlace method"));
        return;
      }
      this._colorType = colorType;
      let bpp = constants.COLORTYPE_TO_BPP_MAP[this._colorType];
      this._hasIHDR = true;
      this.metadata({
        width,
        height,
        depth,
        interlace: Boolean(interlace),
        palette: Boolean(colorType & constants.COLORTYPE_PALETTE),
        color: Boolean(colorType & constants.COLORTYPE_COLOR),
        alpha: Boolean(colorType & constants.COLORTYPE_ALPHA),
        bpp,
        colorType
      });
      this._handleChunkEnd();
    };
    Parser.prototype._handlePLTE = function(length) {
      this.read(length, this._parsePLTE.bind(this));
    };
    Parser.prototype._parsePLTE = function(data) {
      this._crc.write(data);
      let entries = Math.floor(data.length / 3);
      for (let i = 0; i < entries; i++) {
        this._palette.push([data[i * 3], data[i * 3 + 1], data[i * 3 + 2], 255]);
      }
      this.palette(this._palette);
      this._handleChunkEnd();
    };
    Parser.prototype._handleTRNS = function(length) {
      this.simpleTransparency();
      this.read(length, this._parseTRNS.bind(this));
    };
    Parser.prototype._parseTRNS = function(data) {
      this._crc.write(data);
      if (this._colorType === constants.COLORTYPE_PALETTE_COLOR) {
        if (this._palette.length === 0) {
          this.error(new Error("Transparency chunk must be after palette"));
          return;
        }
        if (data.length > this._palette.length) {
          this.error(new Error("More transparent colors than palette size"));
          return;
        }
        for (let i = 0; i < data.length; i++) {
          this._palette[i][3] = data[i];
        }
        this.palette(this._palette);
      }
      if (this._colorType === constants.COLORTYPE_GRAYSCALE) {
        this.transColor([data.readUInt16BE(0)]);
      }
      if (this._colorType === constants.COLORTYPE_COLOR) {
        this.transColor([
          data.readUInt16BE(0),
          data.readUInt16BE(2),
          data.readUInt16BE(4)
        ]);
      }
      this._handleChunkEnd();
    };
    Parser.prototype._handleGAMA = function(length) {
      this.read(length, this._parseGAMA.bind(this));
    };
    Parser.prototype._parseGAMA = function(data) {
      this._crc.write(data);
      this.gamma(data.readUInt32BE(0) / constants.GAMMA_DIVISION);
      this._handleChunkEnd();
    };
    Parser.prototype._handleIDAT = function(length) {
      if (!this._emittedHeadersFinished) {
        this._emittedHeadersFinished = true;
        this.headersFinished();
      }
      this.read(-length, this._parseIDAT.bind(this, length));
    };
    Parser.prototype._parseIDAT = function(length, data) {
      this._crc.write(data);
      if (this._colorType === constants.COLORTYPE_PALETTE_COLOR && this._palette.length === 0) {
        throw new Error("Expected palette not found");
      }
      this.inflateData(data);
      let leftOverLength = length - data.length;
      if (leftOverLength > 0) {
        this._handleIDAT(leftOverLength);
      } else {
        this._handleChunkEnd();
      }
    };
    Parser.prototype._handleIEND = function(length) {
      this.read(length, this._parseIEND.bind(this));
    };
    Parser.prototype._parseIEND = function(data) {
      this._crc.write(data);
      this._hasIEND = true;
      this._handleChunkEnd();
      if (this.finished) {
        this.finished();
      }
    };
  }
});

// node_modules/pngjs/lib/bitmapper.js
var require_bitmapper = __commonJS({
  "node_modules/pngjs/lib/bitmapper.js"(exports) {
    "use strict";
    var interlaceUtils = require_interlace();
    var pixelBppMapper = [
      // 0 - dummy entry
      function() {
      },
      // 1 - L
      // 0: 0, 1: 0, 2: 0, 3: 0xff
      function(pxData, data, pxPos, rawPos) {
        if (rawPos === data.length) {
          throw new Error("Ran out of data");
        }
        let pixel = data[rawPos];
        pxData[pxPos] = pixel;
        pxData[pxPos + 1] = pixel;
        pxData[pxPos + 2] = pixel;
        pxData[pxPos + 3] = 255;
      },
      // 2 - LA
      // 0: 0, 1: 0, 2: 0, 3: 1
      function(pxData, data, pxPos, rawPos) {
        if (rawPos + 1 >= data.length) {
          throw new Error("Ran out of data");
        }
        let pixel = data[rawPos];
        pxData[pxPos] = pixel;
        pxData[pxPos + 1] = pixel;
        pxData[pxPos + 2] = pixel;
        pxData[pxPos + 3] = data[rawPos + 1];
      },
      // 3 - RGB
      // 0: 0, 1: 1, 2: 2, 3: 0xff
      function(pxData, data, pxPos, rawPos) {
        if (rawPos + 2 >= data.length) {
          throw new Error("Ran out of data");
        }
        pxData[pxPos] = data[rawPos];
        pxData[pxPos + 1] = data[rawPos + 1];
        pxData[pxPos + 2] = data[rawPos + 2];
        pxData[pxPos + 3] = 255;
      },
      // 4 - RGBA
      // 0: 0, 1: 1, 2: 2, 3: 3
      function(pxData, data, pxPos, rawPos) {
        if (rawPos + 3 >= data.length) {
          throw new Error("Ran out of data");
        }
        pxData[pxPos] = data[rawPos];
        pxData[pxPos + 1] = data[rawPos + 1];
        pxData[pxPos + 2] = data[rawPos + 2];
        pxData[pxPos + 3] = data[rawPos + 3];
      }
    ];
    var pixelBppCustomMapper = [
      // 0 - dummy entry
      function() {
      },
      // 1 - L
      // 0: 0, 1: 0, 2: 0, 3: 0xff
      function(pxData, pixelData, pxPos, maxBit) {
        let pixel = pixelData[0];
        pxData[pxPos] = pixel;
        pxData[pxPos + 1] = pixel;
        pxData[pxPos + 2] = pixel;
        pxData[pxPos + 3] = maxBit;
      },
      // 2 - LA
      // 0: 0, 1: 0, 2: 0, 3: 1
      function(pxData, pixelData, pxPos) {
        let pixel = pixelData[0];
        pxData[pxPos] = pixel;
        pxData[pxPos + 1] = pixel;
        pxData[pxPos + 2] = pixel;
        pxData[pxPos + 3] = pixelData[1];
      },
      // 3 - RGB
      // 0: 0, 1: 1, 2: 2, 3: 0xff
      function(pxData, pixelData, pxPos, maxBit) {
        pxData[pxPos] = pixelData[0];
        pxData[pxPos + 1] = pixelData[1];
        pxData[pxPos + 2] = pixelData[2];
        pxData[pxPos + 3] = maxBit;
      },
      // 4 - RGBA
      // 0: 0, 1: 1, 2: 2, 3: 3
      function(pxData, pixelData, pxPos) {
        pxData[pxPos] = pixelData[0];
        pxData[pxPos + 1] = pixelData[1];
        pxData[pxPos + 2] = pixelData[2];
        pxData[pxPos + 3] = pixelData[3];
      }
    ];
    function bitRetriever(data, depth) {
      let leftOver = [];
      let i = 0;
      function split() {
        if (i === data.length) {
          throw new Error("Ran out of data");
        }
        let byte = data[i];
        i++;
        let byte8, byte7, byte6, byte5, byte4, byte3, byte2, byte1;
        switch (depth) {
          default:
            throw new Error("unrecognised depth");
          case 16:
            byte2 = data[i];
            i++;
            leftOver.push((byte << 8) + byte2);
            break;
          case 4:
            byte2 = byte & 15;
            byte1 = byte >> 4;
            leftOver.push(byte1, byte2);
            break;
          case 2:
            byte4 = byte & 3;
            byte3 = byte >> 2 & 3;
            byte2 = byte >> 4 & 3;
            byte1 = byte >> 6 & 3;
            leftOver.push(byte1, byte2, byte3, byte4);
            break;
          case 1:
            byte8 = byte & 1;
            byte7 = byte >> 1 & 1;
            byte6 = byte >> 2 & 1;
            byte5 = byte >> 3 & 1;
            byte4 = byte >> 4 & 1;
            byte3 = byte >> 5 & 1;
            byte2 = byte >> 6 & 1;
            byte1 = byte >> 7 & 1;
            leftOver.push(byte1, byte2, byte3, byte4, byte5, byte6, byte7, byte8);
            break;
        }
      }
      return {
        get: function(count) {
          while (leftOver.length < count) {
            split();
          }
          let returner = leftOver.slice(0, count);
          leftOver = leftOver.slice(count);
          return returner;
        },
        resetAfterLine: function() {
          leftOver.length = 0;
        },
        end: function() {
          if (i !== data.length) {
            throw new Error("extra data found");
          }
        }
      };
    }
    function mapImage8Bit(image, pxData, getPxPos, bpp, data, rawPos) {
      let imageWidth = image.width;
      let imageHeight = image.height;
      let imagePass = image.index;
      for (let y = 0; y < imageHeight; y++) {
        for (let x = 0; x < imageWidth; x++) {
          let pxPos = getPxPos(x, y, imagePass);
          pixelBppMapper[bpp](pxData, data, pxPos, rawPos);
          rawPos += bpp;
        }
      }
      return rawPos;
    }
    function mapImageCustomBit(image, pxData, getPxPos, bpp, bits, maxBit) {
      let imageWidth = image.width;
      let imageHeight = image.height;
      let imagePass = image.index;
      for (let y = 0; y < imageHeight; y++) {
        for (let x = 0; x < imageWidth; x++) {
          let pixelData = bits.get(bpp);
          let pxPos = getPxPos(x, y, imagePass);
          pixelBppCustomMapper[bpp](pxData, pixelData, pxPos, maxBit);
        }
        bits.resetAfterLine();
      }
    }
    exports.dataToBitMap = function(data, bitmapInfo) {
      let width = bitmapInfo.width;
      let height = bitmapInfo.height;
      let depth = bitmapInfo.depth;
      let bpp = bitmapInfo.bpp;
      let interlace = bitmapInfo.interlace;
      let bits;
      if (depth !== 8) {
        bits = bitRetriever(data, depth);
      }
      let pxData;
      if (depth <= 8) {
        pxData = Buffer.alloc(width * height * 4);
      } else {
        pxData = new Uint16Array(width * height * 4);
      }
      let maxBit = Math.pow(2, depth) - 1;
      let rawPos = 0;
      let images;
      let getPxPos;
      if (interlace) {
        images = interlaceUtils.getImagePasses(width, height);
        getPxPos = interlaceUtils.getInterlaceIterator(width, height);
      } else {
        let nonInterlacedPxPos = 0;
        getPxPos = function() {
          let returner = nonInterlacedPxPos;
          nonInterlacedPxPos += 4;
          return returner;
        };
        images = [{ width, height }];
      }
      for (let imageIndex = 0; imageIndex < images.length; imageIndex++) {
        if (depth === 8) {
          rawPos = mapImage8Bit(
            images[imageIndex],
            pxData,
            getPxPos,
            bpp,
            data,
            rawPos
          );
        } else {
          mapImageCustomBit(
            images[imageIndex],
            pxData,
            getPxPos,
            bpp,
            bits,
            maxBit
          );
        }
      }
      if (depth === 8) {
        if (rawPos !== data.length) {
          throw new Error("extra data found");
        }
      } else {
        bits.end();
      }
      return pxData;
    };
  }
});

// node_modules/pngjs/lib/format-normaliser.js
var require_format_normaliser = __commonJS({
  "node_modules/pngjs/lib/format-normaliser.js"(exports, module) {
    "use strict";
    function dePalette(indata, outdata, width, height, palette) {
      let pxPos = 0;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          let color = palette[indata[pxPos]];
          if (!color) {
            throw new Error("index " + indata[pxPos] + " not in palette");
          }
          for (let i = 0; i < 4; i++) {
            outdata[pxPos + i] = color[i];
          }
          pxPos += 4;
        }
      }
    }
    function replaceTransparentColor(indata, outdata, width, height, transColor) {
      let pxPos = 0;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          let makeTrans = false;
          if (transColor.length === 1) {
            if (transColor[0] === indata[pxPos]) {
              makeTrans = true;
            }
          } else if (transColor[0] === indata[pxPos] && transColor[1] === indata[pxPos + 1] && transColor[2] === indata[pxPos + 2]) {
            makeTrans = true;
          }
          if (makeTrans) {
            for (let i = 0; i < 4; i++) {
              outdata[pxPos + i] = 0;
            }
          }
          pxPos += 4;
        }
      }
    }
    function scaleDepth(indata, outdata, width, height, depth) {
      let maxOutSample = 255;
      let maxInSample = Math.pow(2, depth) - 1;
      let pxPos = 0;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          for (let i = 0; i < 4; i++) {
            outdata[pxPos + i] = Math.floor(
              indata[pxPos + i] * maxOutSample / maxInSample + 0.5
            );
          }
          pxPos += 4;
        }
      }
    }
    module.exports = function(indata, imageData, skipRescale = false) {
      let depth = imageData.depth;
      let width = imageData.width;
      let height = imageData.height;
      let colorType = imageData.colorType;
      let transColor = imageData.transColor;
      let palette = imageData.palette;
      let outdata = indata;
      if (colorType === 3) {
        dePalette(indata, outdata, width, height, palette);
      } else {
        if (transColor) {
          replaceTransparentColor(indata, outdata, width, height, transColor);
        }
        if (depth !== 8 && !skipRescale) {
          if (depth === 16) {
            outdata = Buffer.alloc(width * height * 4);
          }
          scaleDepth(indata, outdata, width, height, depth);
        }
      }
      return outdata;
    };
  }
});

// node_modules/pngjs/lib/parser-async.js
var require_parser_async = __commonJS({
  "node_modules/pngjs/lib/parser-async.js"(exports, module) {
    "use strict";
    var util = __require("util");
    var zlib = __require("zlib");
    var ChunkStream = require_chunkstream();
    var FilterAsync = require_filter_parse_async();
    var Parser = require_parser();
    var bitmapper = require_bitmapper();
    var formatNormaliser = require_format_normaliser();
    var ParserAsync = module.exports = function(options) {
      ChunkStream.call(this);
      this._parser = new Parser(options, {
        read: this.read.bind(this),
        error: this._handleError.bind(this),
        metadata: this._handleMetaData.bind(this),
        gamma: this.emit.bind(this, "gamma"),
        palette: this._handlePalette.bind(this),
        transColor: this._handleTransColor.bind(this),
        finished: this._finished.bind(this),
        inflateData: this._inflateData.bind(this),
        simpleTransparency: this._simpleTransparency.bind(this),
        headersFinished: this._headersFinished.bind(this)
      });
      this._options = options;
      this.writable = true;
      this._parser.start();
    };
    util.inherits(ParserAsync, ChunkStream);
    ParserAsync.prototype._handleError = function(err) {
      this.emit("error", err);
      this.writable = false;
      this.destroy();
      if (this._inflate && this._inflate.destroy) {
        this._inflate.destroy();
      }
      if (this._filter) {
        this._filter.destroy();
        this._filter.on("error", function() {
        });
      }
      this.errord = true;
    };
    ParserAsync.prototype._inflateData = function(data) {
      if (!this._inflate) {
        if (this._bitmapInfo.interlace) {
          this._inflate = zlib.createInflate();
          this._inflate.on("error", this.emit.bind(this, "error"));
          this._filter.on("complete", this._complete.bind(this));
          this._inflate.pipe(this._filter);
        } else {
          let rowSize = (this._bitmapInfo.width * this._bitmapInfo.bpp * this._bitmapInfo.depth + 7 >> 3) + 1;
          let imageSize = rowSize * this._bitmapInfo.height;
          let chunkSize = Math.max(imageSize, zlib.Z_MIN_CHUNK);
          this._inflate = zlib.createInflate({ chunkSize });
          let leftToInflate = imageSize;
          let emitError = this.emit.bind(this, "error");
          this._inflate.on("error", function(err) {
            if (!leftToInflate) {
              return;
            }
            emitError(err);
          });
          this._filter.on("complete", this._complete.bind(this));
          let filterWrite = this._filter.write.bind(this._filter);
          this._inflate.on("data", function(chunk) {
            if (!leftToInflate) {
              return;
            }
            if (chunk.length > leftToInflate) {
              chunk = chunk.slice(0, leftToInflate);
            }
            leftToInflate -= chunk.length;
            filterWrite(chunk);
          });
          this._inflate.on("end", this._filter.end.bind(this._filter));
        }
      }
      this._inflate.write(data);
    };
    ParserAsync.prototype._handleMetaData = function(metaData) {
      this._metaData = metaData;
      this._bitmapInfo = Object.create(metaData);
      this._filter = new FilterAsync(this._bitmapInfo);
    };
    ParserAsync.prototype._handleTransColor = function(transColor) {
      this._bitmapInfo.transColor = transColor;
    };
    ParserAsync.prototype._handlePalette = function(palette) {
      this._bitmapInfo.palette = palette;
    };
    ParserAsync.prototype._simpleTransparency = function() {
      this._metaData.alpha = true;
    };
    ParserAsync.prototype._headersFinished = function() {
      this.emit("metadata", this._metaData);
    };
    ParserAsync.prototype._finished = function() {
      if (this.errord) {
        return;
      }
      if (!this._inflate) {
        this.emit("error", "No Inflate block");
      } else {
        this._inflate.end();
      }
    };
    ParserAsync.prototype._complete = function(filteredData) {
      if (this.errord) {
        return;
      }
      let normalisedBitmapData;
      try {
        let bitmapData = bitmapper.dataToBitMap(filteredData, this._bitmapInfo);
        normalisedBitmapData = formatNormaliser(
          bitmapData,
          this._bitmapInfo,
          this._options.skipRescale
        );
        bitmapData = null;
      } catch (ex) {
        this._handleError(ex);
        return;
      }
      this.emit("parsed", normalisedBitmapData);
    };
  }
});

// node_modules/pngjs/lib/bitpacker.js
var require_bitpacker = __commonJS({
  "node_modules/pngjs/lib/bitpacker.js"(exports, module) {
    "use strict";
    var constants = require_constants();
    module.exports = function(dataIn, width, height, options) {
      let outHasAlpha = [constants.COLORTYPE_COLOR_ALPHA, constants.COLORTYPE_ALPHA].indexOf(
        options.colorType
      ) !== -1;
      if (options.colorType === options.inputColorType) {
        let bigEndian = (function() {
          let buffer = new ArrayBuffer(2);
          new DataView(buffer).setInt16(
            0,
            256,
            true
            /* littleEndian */
          );
          return new Int16Array(buffer)[0] !== 256;
        })();
        if (options.bitDepth === 8 || options.bitDepth === 16 && bigEndian) {
          return dataIn;
        }
      }
      let data = options.bitDepth !== 16 ? dataIn : new Uint16Array(dataIn.buffer);
      let maxValue = 255;
      let inBpp = constants.COLORTYPE_TO_BPP_MAP[options.inputColorType];
      if (inBpp === 4 && !options.inputHasAlpha) {
        inBpp = 3;
      }
      let outBpp = constants.COLORTYPE_TO_BPP_MAP[options.colorType];
      if (options.bitDepth === 16) {
        maxValue = 65535;
        outBpp *= 2;
      }
      let outData = Buffer.alloc(width * height * outBpp);
      let inIndex = 0;
      let outIndex = 0;
      let bgColor = options.bgColor || {};
      if (bgColor.red === void 0) {
        bgColor.red = maxValue;
      }
      if (bgColor.green === void 0) {
        bgColor.green = maxValue;
      }
      if (bgColor.blue === void 0) {
        bgColor.blue = maxValue;
      }
      function getRGBA() {
        let red;
        let green;
        let blue;
        let alpha = maxValue;
        switch (options.inputColorType) {
          case constants.COLORTYPE_COLOR_ALPHA:
            alpha = data[inIndex + 3];
            red = data[inIndex];
            green = data[inIndex + 1];
            blue = data[inIndex + 2];
            break;
          case constants.COLORTYPE_COLOR:
            red = data[inIndex];
            green = data[inIndex + 1];
            blue = data[inIndex + 2];
            break;
          case constants.COLORTYPE_ALPHA:
            alpha = data[inIndex + 1];
            red = data[inIndex];
            green = red;
            blue = red;
            break;
          case constants.COLORTYPE_GRAYSCALE:
            red = data[inIndex];
            green = red;
            blue = red;
            break;
          default:
            throw new Error(
              "input color type:" + options.inputColorType + " is not supported at present"
            );
        }
        if (options.inputHasAlpha) {
          if (!outHasAlpha) {
            alpha /= maxValue;
            red = Math.min(
              Math.max(Math.round((1 - alpha) * bgColor.red + alpha * red), 0),
              maxValue
            );
            green = Math.min(
              Math.max(Math.round((1 - alpha) * bgColor.green + alpha * green), 0),
              maxValue
            );
            blue = Math.min(
              Math.max(Math.round((1 - alpha) * bgColor.blue + alpha * blue), 0),
              maxValue
            );
          }
        }
        return { red, green, blue, alpha };
      }
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          let rgba = getRGBA(data, inIndex);
          switch (options.colorType) {
            case constants.COLORTYPE_COLOR_ALPHA:
            case constants.COLORTYPE_COLOR:
              if (options.bitDepth === 8) {
                outData[outIndex] = rgba.red;
                outData[outIndex + 1] = rgba.green;
                outData[outIndex + 2] = rgba.blue;
                if (outHasAlpha) {
                  outData[outIndex + 3] = rgba.alpha;
                }
              } else {
                outData.writeUInt16BE(rgba.red, outIndex);
                outData.writeUInt16BE(rgba.green, outIndex + 2);
                outData.writeUInt16BE(rgba.blue, outIndex + 4);
                if (outHasAlpha) {
                  outData.writeUInt16BE(rgba.alpha, outIndex + 6);
                }
              }
              break;
            case constants.COLORTYPE_ALPHA:
            case constants.COLORTYPE_GRAYSCALE: {
              let grayscale = (rgba.red + rgba.green + rgba.blue) / 3;
              if (options.bitDepth === 8) {
                outData[outIndex] = grayscale;
                if (outHasAlpha) {
                  outData[outIndex + 1] = rgba.alpha;
                }
              } else {
                outData.writeUInt16BE(grayscale, outIndex);
                if (outHasAlpha) {
                  outData.writeUInt16BE(rgba.alpha, outIndex + 2);
                }
              }
              break;
            }
            default:
              throw new Error("unrecognised color Type " + options.colorType);
          }
          inIndex += inBpp;
          outIndex += outBpp;
        }
      }
      return outData;
    };
  }
});

// node_modules/pngjs/lib/filter-pack.js
var require_filter_pack = __commonJS({
  "node_modules/pngjs/lib/filter-pack.js"(exports, module) {
    "use strict";
    var paethPredictor = require_paeth_predictor();
    function filterNone(pxData, pxPos, byteWidth, rawData, rawPos) {
      for (let x = 0; x < byteWidth; x++) {
        rawData[rawPos + x] = pxData[pxPos + x];
      }
    }
    function filterSumNone(pxData, pxPos, byteWidth) {
      let sum = 0;
      let length = pxPos + byteWidth;
      for (let i = pxPos; i < length; i++) {
        sum += Math.abs(pxData[i]);
      }
      return sum;
    }
    function filterSub(pxData, pxPos, byteWidth, rawData, rawPos, bpp) {
      for (let x = 0; x < byteWidth; x++) {
        let left = x >= bpp ? pxData[pxPos + x - bpp] : 0;
        let val = pxData[pxPos + x] - left;
        rawData[rawPos + x] = val;
      }
    }
    function filterSumSub(pxData, pxPos, byteWidth, bpp) {
      let sum = 0;
      for (let x = 0; x < byteWidth; x++) {
        let left = x >= bpp ? pxData[pxPos + x - bpp] : 0;
        let val = pxData[pxPos + x] - left;
        sum += Math.abs(val);
      }
      return sum;
    }
    function filterUp(pxData, pxPos, byteWidth, rawData, rawPos) {
      for (let x = 0; x < byteWidth; x++) {
        let up = pxPos > 0 ? pxData[pxPos + x - byteWidth] : 0;
        let val = pxData[pxPos + x] - up;
        rawData[rawPos + x] = val;
      }
    }
    function filterSumUp(pxData, pxPos, byteWidth) {
      let sum = 0;
      let length = pxPos + byteWidth;
      for (let x = pxPos; x < length; x++) {
        let up = pxPos > 0 ? pxData[x - byteWidth] : 0;
        let val = pxData[x] - up;
        sum += Math.abs(val);
      }
      return sum;
    }
    function filterAvg(pxData, pxPos, byteWidth, rawData, rawPos, bpp) {
      for (let x = 0; x < byteWidth; x++) {
        let left = x >= bpp ? pxData[pxPos + x - bpp] : 0;
        let up = pxPos > 0 ? pxData[pxPos + x - byteWidth] : 0;
        let val = pxData[pxPos + x] - (left + up >> 1);
        rawData[rawPos + x] = val;
      }
    }
    function filterSumAvg(pxData, pxPos, byteWidth, bpp) {
      let sum = 0;
      for (let x = 0; x < byteWidth; x++) {
        let left = x >= bpp ? pxData[pxPos + x - bpp] : 0;
        let up = pxPos > 0 ? pxData[pxPos + x - byteWidth] : 0;
        let val = pxData[pxPos + x] - (left + up >> 1);
        sum += Math.abs(val);
      }
      return sum;
    }
    function filterPaeth(pxData, pxPos, byteWidth, rawData, rawPos, bpp) {
      for (let x = 0; x < byteWidth; x++) {
        let left = x >= bpp ? pxData[pxPos + x - bpp] : 0;
        let up = pxPos > 0 ? pxData[pxPos + x - byteWidth] : 0;
        let upleft = pxPos > 0 && x >= bpp ? pxData[pxPos + x - (byteWidth + bpp)] : 0;
        let val = pxData[pxPos + x] - paethPredictor(left, up, upleft);
        rawData[rawPos + x] = val;
      }
    }
    function filterSumPaeth(pxData, pxPos, byteWidth, bpp) {
      let sum = 0;
      for (let x = 0; x < byteWidth; x++) {
        let left = x >= bpp ? pxData[pxPos + x - bpp] : 0;
        let up = pxPos > 0 ? pxData[pxPos + x - byteWidth] : 0;
        let upleft = pxPos > 0 && x >= bpp ? pxData[pxPos + x - (byteWidth + bpp)] : 0;
        let val = pxData[pxPos + x] - paethPredictor(left, up, upleft);
        sum += Math.abs(val);
      }
      return sum;
    }
    var filters = {
      0: filterNone,
      1: filterSub,
      2: filterUp,
      3: filterAvg,
      4: filterPaeth
    };
    var filterSums = {
      0: filterSumNone,
      1: filterSumSub,
      2: filterSumUp,
      3: filterSumAvg,
      4: filterSumPaeth
    };
    module.exports = function(pxData, width, height, options, bpp) {
      let filterTypes;
      if (!("filterType" in options) || options.filterType === -1) {
        filterTypes = [0, 1, 2, 3, 4];
      } else if (typeof options.filterType === "number") {
        filterTypes = [options.filterType];
      } else {
        throw new Error("unrecognised filter types");
      }
      if (options.bitDepth === 16) {
        bpp *= 2;
      }
      let byteWidth = width * bpp;
      let rawPos = 0;
      let pxPos = 0;
      let rawData = Buffer.alloc((byteWidth + 1) * height);
      let sel = filterTypes[0];
      for (let y = 0; y < height; y++) {
        if (filterTypes.length > 1) {
          let min = Infinity;
          for (let i = 0; i < filterTypes.length; i++) {
            let sum = filterSums[filterTypes[i]](pxData, pxPos, byteWidth, bpp);
            if (sum < min) {
              sel = filterTypes[i];
              min = sum;
            }
          }
        }
        rawData[rawPos] = sel;
        rawPos++;
        filters[sel](pxData, pxPos, byteWidth, rawData, rawPos, bpp);
        rawPos += byteWidth;
        pxPos += byteWidth;
      }
      return rawData;
    };
  }
});

// node_modules/pngjs/lib/packer.js
var require_packer = __commonJS({
  "node_modules/pngjs/lib/packer.js"(exports, module) {
    "use strict";
    var constants = require_constants();
    var CrcStream = require_crc();
    var bitPacker = require_bitpacker();
    var filter = require_filter_pack();
    var zlib = __require("zlib");
    var Packer = module.exports = function(options) {
      this._options = options;
      options.deflateChunkSize = options.deflateChunkSize || 32 * 1024;
      options.deflateLevel = options.deflateLevel != null ? options.deflateLevel : 9;
      options.deflateStrategy = options.deflateStrategy != null ? options.deflateStrategy : 3;
      options.inputHasAlpha = options.inputHasAlpha != null ? options.inputHasAlpha : true;
      options.deflateFactory = options.deflateFactory || zlib.createDeflate;
      options.bitDepth = options.bitDepth || 8;
      options.colorType = typeof options.colorType === "number" ? options.colorType : constants.COLORTYPE_COLOR_ALPHA;
      options.inputColorType = typeof options.inputColorType === "number" ? options.inputColorType : constants.COLORTYPE_COLOR_ALPHA;
      if ([
        constants.COLORTYPE_GRAYSCALE,
        constants.COLORTYPE_COLOR,
        constants.COLORTYPE_COLOR_ALPHA,
        constants.COLORTYPE_ALPHA
      ].indexOf(options.colorType) === -1) {
        throw new Error(
          "option color type:" + options.colorType + " is not supported at present"
        );
      }
      if ([
        constants.COLORTYPE_GRAYSCALE,
        constants.COLORTYPE_COLOR,
        constants.COLORTYPE_COLOR_ALPHA,
        constants.COLORTYPE_ALPHA
      ].indexOf(options.inputColorType) === -1) {
        throw new Error(
          "option input color type:" + options.inputColorType + " is not supported at present"
        );
      }
      if (options.bitDepth !== 8 && options.bitDepth !== 16) {
        throw new Error(
          "option bit depth:" + options.bitDepth + " is not supported at present"
        );
      }
    };
    Packer.prototype.getDeflateOptions = function() {
      return {
        chunkSize: this._options.deflateChunkSize,
        level: this._options.deflateLevel,
        strategy: this._options.deflateStrategy
      };
    };
    Packer.prototype.createDeflate = function() {
      return this._options.deflateFactory(this.getDeflateOptions());
    };
    Packer.prototype.filterData = function(data, width, height) {
      let packedData = bitPacker(data, width, height, this._options);
      let bpp = constants.COLORTYPE_TO_BPP_MAP[this._options.colorType];
      let filteredData = filter(packedData, width, height, this._options, bpp);
      return filteredData;
    };
    Packer.prototype._packChunk = function(type, data) {
      let len = data ? data.length : 0;
      let buf = Buffer.alloc(len + 12);
      buf.writeUInt32BE(len, 0);
      buf.writeUInt32BE(type, 4);
      if (data) {
        data.copy(buf, 8);
      }
      buf.writeInt32BE(
        CrcStream.crc32(buf.slice(4, buf.length - 4)),
        buf.length - 4
      );
      return buf;
    };
    Packer.prototype.packGAMA = function(gamma) {
      let buf = Buffer.alloc(4);
      buf.writeUInt32BE(Math.floor(gamma * constants.GAMMA_DIVISION), 0);
      return this._packChunk(constants.TYPE_gAMA, buf);
    };
    Packer.prototype.packIHDR = function(width, height) {
      let buf = Buffer.alloc(13);
      buf.writeUInt32BE(width, 0);
      buf.writeUInt32BE(height, 4);
      buf[8] = this._options.bitDepth;
      buf[9] = this._options.colorType;
      buf[10] = 0;
      buf[11] = 0;
      buf[12] = 0;
      return this._packChunk(constants.TYPE_IHDR, buf);
    };
    Packer.prototype.packIDAT = function(data) {
      return this._packChunk(constants.TYPE_IDAT, data);
    };
    Packer.prototype.packIEND = function() {
      return this._packChunk(constants.TYPE_IEND, null);
    };
  }
});

// node_modules/pngjs/lib/packer-async.js
var require_packer_async = __commonJS({
  "node_modules/pngjs/lib/packer-async.js"(exports, module) {
    "use strict";
    var util = __require("util");
    var Stream = __require("stream");
    var constants = require_constants();
    var Packer = require_packer();
    var PackerAsync = module.exports = function(opt) {
      Stream.call(this);
      let options = opt || {};
      this._packer = new Packer(options);
      this._deflate = this._packer.createDeflate();
      this.readable = true;
    };
    util.inherits(PackerAsync, Stream);
    PackerAsync.prototype.pack = function(data, width, height, gamma) {
      this.emit("data", Buffer.from(constants.PNG_SIGNATURE));
      this.emit("data", this._packer.packIHDR(width, height));
      if (gamma) {
        this.emit("data", this._packer.packGAMA(gamma));
      }
      let filteredData = this._packer.filterData(data, width, height);
      this._deflate.on("error", this.emit.bind(this, "error"));
      this._deflate.on(
        "data",
        function(compressedData) {
          this.emit("data", this._packer.packIDAT(compressedData));
        }.bind(this)
      );
      this._deflate.on(
        "end",
        function() {
          this.emit("data", this._packer.packIEND());
          this.emit("end");
        }.bind(this)
      );
      this._deflate.end(filteredData);
    };
  }
});

// node_modules/pngjs/lib/sync-inflate.js
var require_sync_inflate = __commonJS({
  "node_modules/pngjs/lib/sync-inflate.js"(exports, module) {
    "use strict";
    var assert = __require("assert").ok;
    var zlib = __require("zlib");
    var util = __require("util");
    var kMaxLength = __require("buffer").kMaxLength;
    function Inflate(opts) {
      if (!(this instanceof Inflate)) {
        return new Inflate(opts);
      }
      if (opts && opts.chunkSize < zlib.Z_MIN_CHUNK) {
        opts.chunkSize = zlib.Z_MIN_CHUNK;
      }
      zlib.Inflate.call(this, opts);
      this._offset = this._offset === void 0 ? this._outOffset : this._offset;
      this._buffer = this._buffer || this._outBuffer;
      if (opts && opts.maxLength != null) {
        this._maxLength = opts.maxLength;
      }
    }
    function createInflate(opts) {
      return new Inflate(opts);
    }
    function _close(engine, callback) {
      if (callback) {
        process.nextTick(callback);
      }
      if (!engine._handle) {
        return;
      }
      engine._handle.close();
      engine._handle = null;
    }
    Inflate.prototype._processChunk = function(chunk, flushFlag, asyncCb) {
      if (typeof asyncCb === "function") {
        return zlib.Inflate._processChunk.call(this, chunk, flushFlag, asyncCb);
      }
      let self = this;
      let availInBefore = chunk && chunk.length;
      let availOutBefore = this._chunkSize - this._offset;
      let leftToInflate = this._maxLength;
      let inOff = 0;
      let buffers = [];
      let nread = 0;
      let error;
      this.on("error", function(err) {
        error = err;
      });
      function handleChunk(availInAfter, availOutAfter) {
        if (self._hadError) {
          return;
        }
        let have = availOutBefore - availOutAfter;
        assert(have >= 0, "have should not go down");
        if (have > 0) {
          let out = self._buffer.slice(self._offset, self._offset + have);
          self._offset += have;
          if (out.length > leftToInflate) {
            out = out.slice(0, leftToInflate);
          }
          buffers.push(out);
          nread += out.length;
          leftToInflate -= out.length;
          if (leftToInflate === 0) {
            return false;
          }
        }
        if (availOutAfter === 0 || self._offset >= self._chunkSize) {
          availOutBefore = self._chunkSize;
          self._offset = 0;
          self._buffer = Buffer.allocUnsafe(self._chunkSize);
        }
        if (availOutAfter === 0) {
          inOff += availInBefore - availInAfter;
          availInBefore = availInAfter;
          return true;
        }
        return false;
      }
      assert(this._handle, "zlib binding closed");
      let res;
      do {
        res = this._handle.writeSync(
          flushFlag,
          chunk,
          // in
          inOff,
          // in_off
          availInBefore,
          // in_len
          this._buffer,
          // out
          this._offset,
          //out_off
          availOutBefore
        );
        res = res || this._writeState;
      } while (!this._hadError && handleChunk(res[0], res[1]));
      if (this._hadError) {
        throw error;
      }
      if (nread >= kMaxLength) {
        _close(this);
        throw new RangeError(
          "Cannot create final Buffer. It would be larger than 0x" + kMaxLength.toString(16) + " bytes"
        );
      }
      let buf = Buffer.concat(buffers, nread);
      _close(this);
      return buf;
    };
    util.inherits(Inflate, zlib.Inflate);
    function zlibBufferSync(engine, buffer) {
      if (typeof buffer === "string") {
        buffer = Buffer.from(buffer);
      }
      if (!(buffer instanceof Buffer)) {
        throw new TypeError("Not a string or buffer");
      }
      let flushFlag = engine._finishFlushFlag;
      if (flushFlag == null) {
        flushFlag = zlib.Z_FINISH;
      }
      return engine._processChunk(buffer, flushFlag);
    }
    function inflateSync(buffer, opts) {
      return zlibBufferSync(new Inflate(opts), buffer);
    }
    module.exports = exports = inflateSync;
    exports.Inflate = Inflate;
    exports.createInflate = createInflate;
    exports.inflateSync = inflateSync;
  }
});

// node_modules/pngjs/lib/sync-reader.js
var require_sync_reader = __commonJS({
  "node_modules/pngjs/lib/sync-reader.js"(exports, module) {
    "use strict";
    var SyncReader = module.exports = function(buffer) {
      this._buffer = buffer;
      this._reads = [];
    };
    SyncReader.prototype.read = function(length, callback) {
      this._reads.push({
        length: Math.abs(length),
        // if length < 0 then at most this length
        allowLess: length < 0,
        func: callback
      });
    };
    SyncReader.prototype.process = function() {
      while (this._reads.length > 0 && this._buffer.length) {
        let read = this._reads[0];
        if (this._buffer.length && (this._buffer.length >= read.length || read.allowLess)) {
          this._reads.shift();
          let buf = this._buffer;
          this._buffer = buf.slice(read.length);
          read.func.call(this, buf.slice(0, read.length));
        } else {
          break;
        }
      }
      if (this._reads.length > 0) {
        throw new Error("There are some read requests waitng on finished stream");
      }
      if (this._buffer.length > 0) {
        throw new Error("unrecognised content at end of stream");
      }
    };
  }
});

// node_modules/pngjs/lib/filter-parse-sync.js
var require_filter_parse_sync = __commonJS({
  "node_modules/pngjs/lib/filter-parse-sync.js"(exports) {
    "use strict";
    var SyncReader = require_sync_reader();
    var Filter = require_filter_parse();
    exports.process = function(inBuffer, bitmapInfo) {
      let outBuffers = [];
      let reader = new SyncReader(inBuffer);
      let filter = new Filter(bitmapInfo, {
        read: reader.read.bind(reader),
        write: function(bufferPart) {
          outBuffers.push(bufferPart);
        },
        complete: function() {
        }
      });
      filter.start();
      reader.process();
      return Buffer.concat(outBuffers);
    };
  }
});

// node_modules/pngjs/lib/parser-sync.js
var require_parser_sync = __commonJS({
  "node_modules/pngjs/lib/parser-sync.js"(exports, module) {
    "use strict";
    var hasSyncZlib = true;
    var zlib = __require("zlib");
    var inflateSync = require_sync_inflate();
    if (!zlib.deflateSync) {
      hasSyncZlib = false;
    }
    var SyncReader = require_sync_reader();
    var FilterSync = require_filter_parse_sync();
    var Parser = require_parser();
    var bitmapper = require_bitmapper();
    var formatNormaliser = require_format_normaliser();
    module.exports = function(buffer, options) {
      if (!hasSyncZlib) {
        throw new Error(
          "To use the sync capability of this library in old node versions, please pin pngjs to v2.3.0"
        );
      }
      let err;
      function handleError(_err_) {
        err = _err_;
      }
      let metaData;
      function handleMetaData(_metaData_) {
        metaData = _metaData_;
      }
      function handleTransColor(transColor) {
        metaData.transColor = transColor;
      }
      function handlePalette(palette) {
        metaData.palette = palette;
      }
      function handleSimpleTransparency() {
        metaData.alpha = true;
      }
      let gamma;
      function handleGamma(_gamma_) {
        gamma = _gamma_;
      }
      let inflateDataList = [];
      function handleInflateData(inflatedData2) {
        inflateDataList.push(inflatedData2);
      }
      let reader = new SyncReader(buffer);
      let parser = new Parser(options, {
        read: reader.read.bind(reader),
        error: handleError,
        metadata: handleMetaData,
        gamma: handleGamma,
        palette: handlePalette,
        transColor: handleTransColor,
        inflateData: handleInflateData,
        simpleTransparency: handleSimpleTransparency
      });
      parser.start();
      reader.process();
      if (err) {
        throw err;
      }
      let inflateData = Buffer.concat(inflateDataList);
      inflateDataList.length = 0;
      let inflatedData;
      if (metaData.interlace) {
        inflatedData = zlib.inflateSync(inflateData);
      } else {
        let rowSize = (metaData.width * metaData.bpp * metaData.depth + 7 >> 3) + 1;
        let imageSize = rowSize * metaData.height;
        inflatedData = inflateSync(inflateData, {
          chunkSize: imageSize,
          maxLength: imageSize
        });
      }
      inflateData = null;
      if (!inflatedData || !inflatedData.length) {
        throw new Error("bad png - invalid inflate data response");
      }
      let unfilteredData = FilterSync.process(inflatedData, metaData);
      inflateData = null;
      let bitmapData = bitmapper.dataToBitMap(unfilteredData, metaData);
      unfilteredData = null;
      let normalisedBitmapData = formatNormaliser(
        bitmapData,
        metaData,
        options.skipRescale
      );
      metaData.data = normalisedBitmapData;
      metaData.gamma = gamma || 0;
      return metaData;
    };
  }
});

// node_modules/pngjs/lib/packer-sync.js
var require_packer_sync = __commonJS({
  "node_modules/pngjs/lib/packer-sync.js"(exports, module) {
    "use strict";
    var hasSyncZlib = true;
    var zlib = __require("zlib");
    if (!zlib.deflateSync) {
      hasSyncZlib = false;
    }
    var constants = require_constants();
    var Packer = require_packer();
    module.exports = function(metaData, opt) {
      if (!hasSyncZlib) {
        throw new Error(
          "To use the sync capability of this library in old node versions, please pin pngjs to v2.3.0"
        );
      }
      let options = opt || {};
      let packer = new Packer(options);
      let chunks = [];
      chunks.push(Buffer.from(constants.PNG_SIGNATURE));
      chunks.push(packer.packIHDR(metaData.width, metaData.height));
      if (metaData.gamma) {
        chunks.push(packer.packGAMA(metaData.gamma));
      }
      let filteredData = packer.filterData(
        metaData.data,
        metaData.width,
        metaData.height
      );
      let compressedData = zlib.deflateSync(
        filteredData,
        packer.getDeflateOptions()
      );
      filteredData = null;
      if (!compressedData || !compressedData.length) {
        throw new Error("bad png - invalid compressed data response");
      }
      chunks.push(packer.packIDAT(compressedData));
      chunks.push(packer.packIEND());
      return Buffer.concat(chunks);
    };
  }
});

// node_modules/pngjs/lib/png-sync.js
var require_png_sync = __commonJS({
  "node_modules/pngjs/lib/png-sync.js"(exports) {
    "use strict";
    var parse = require_parser_sync();
    var pack = require_packer_sync();
    exports.read = function(buffer, options) {
      return parse(buffer, options || {});
    };
    exports.write = function(png, options) {
      return pack(png, options);
    };
  }
});

// node_modules/pngjs/lib/png.js
var require_png = __commonJS({
  "node_modules/pngjs/lib/png.js"(exports) {
    "use strict";
    var util = __require("util");
    var Stream = __require("stream");
    var Parser = require_parser_async();
    var Packer = require_packer_async();
    var PNGSync = require_png_sync();
    var PNG2 = exports.PNG = function(options) {
      Stream.call(this);
      options = options || {};
      this.width = options.width | 0;
      this.height = options.height | 0;
      this.data = this.width > 0 && this.height > 0 ? Buffer.alloc(4 * this.width * this.height) : null;
      if (options.fill && this.data) {
        this.data.fill(0);
      }
      this.gamma = 0;
      this.readable = this.writable = true;
      this._parser = new Parser(options);
      this._parser.on("error", this.emit.bind(this, "error"));
      this._parser.on("close", this._handleClose.bind(this));
      this._parser.on("metadata", this._metadata.bind(this));
      this._parser.on("gamma", this._gamma.bind(this));
      this._parser.on(
        "parsed",
        function(data) {
          this.data = data;
          this.emit("parsed", data);
        }.bind(this)
      );
      this._packer = new Packer(options);
      this._packer.on("data", this.emit.bind(this, "data"));
      this._packer.on("end", this.emit.bind(this, "end"));
      this._parser.on("close", this._handleClose.bind(this));
      this._packer.on("error", this.emit.bind(this, "error"));
    };
    util.inherits(PNG2, Stream);
    PNG2.sync = PNGSync;
    PNG2.prototype.pack = function() {
      if (!this.data || !this.data.length) {
        this.emit("error", "No data provided");
        return this;
      }
      process.nextTick(
        function() {
          this._packer.pack(this.data, this.width, this.height, this.gamma);
        }.bind(this)
      );
      return this;
    };
    PNG2.prototype.parse = function(data, callback) {
      if (callback) {
        let onParsed, onError;
        onParsed = function(parsedData) {
          this.removeListener("error", onError);
          this.data = parsedData;
          callback(null, this);
        }.bind(this);
        onError = function(err) {
          this.removeListener("parsed", onParsed);
          callback(err, null);
        }.bind(this);
        this.once("parsed", onParsed);
        this.once("error", onError);
      }
      this.end(data);
      return this;
    };
    PNG2.prototype.write = function(data) {
      this._parser.write(data);
      return true;
    };
    PNG2.prototype.end = function(data) {
      this._parser.end(data);
    };
    PNG2.prototype._metadata = function(metadata) {
      this.width = metadata.width;
      this.height = metadata.height;
      this.emit("metadata", metadata);
    };
    PNG2.prototype._gamma = function(gamma) {
      this.gamma = gamma;
    };
    PNG2.prototype._handleClose = function() {
      if (!this._parser.writable && !this._packer.readable) {
        this.emit("close");
      }
    };
    PNG2.bitblt = function(src, dst, srcX, srcY, width, height, deltaX, deltaY) {
      srcX |= 0;
      srcY |= 0;
      width |= 0;
      height |= 0;
      deltaX |= 0;
      deltaY |= 0;
      if (srcX > src.width || srcY > src.height || srcX + width > src.width || srcY + height > src.height) {
        throw new Error("bitblt reading outside image");
      }
      if (deltaX > dst.width || deltaY > dst.height || deltaX + width > dst.width || deltaY + height > dst.height) {
        throw new Error("bitblt writing outside image");
      }
      for (let y = 0; y < height; y++) {
        src.data.copy(
          dst.data,
          (deltaY + y) * dst.width + deltaX << 2,
          (srcY + y) * src.width + srcX << 2,
          (srcY + y) * src.width + srcX + width << 2
        );
      }
    };
    PNG2.prototype.bitblt = function(dst, srcX, srcY, width, height, deltaX, deltaY) {
      PNG2.bitblt(this, dst, srcX, srcY, width, height, deltaX, deltaY);
      return this;
    };
    PNG2.adjustGamma = function(src) {
      if (src.gamma) {
        for (let y = 0; y < src.height; y++) {
          for (let x = 0; x < src.width; x++) {
            let idx = src.width * y + x << 2;
            for (let i = 0; i < 3; i++) {
              let sample = src.data[idx + i] / 255;
              sample = Math.pow(sample, 1 / 2.2 / src.gamma);
              src.data[idx + i] = Math.round(sample * 255);
            }
          }
        }
        src.gamma = 0;
      }
    };
    PNG2.prototype.adjustGamma = function() {
      PNG2.adjustGamma(this);
    };
  }
});

// server/vercelTelegram.ts
import fs2 from "fs";
import path2 from "path";

// server/telegram.ts
var import_jpeg_js = __toESM(require_jpeg_js(), 1);
var import_pngjs = __toESM(require_png(), 1);
import crypto from "crypto";
import fs from "fs";
import path from "path";

// src/shared/scoring.ts
function sanitizeSafeUrl(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/src/") || trimmed.startsWith("/assets/")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return trimmed;
    }
  } catch {
    return "";
  }
  return "";
}

// src/lib/countryIsoMap.ts
var ISO_NUM_TO_ALPHA2 = {
  "004": "AF",
  "008": "AL",
  "012": "DZ",
  "020": "AD",
  "024": "AO",
  "032": "AR",
  "036": "AU",
  "040": "AT",
  "031": "AZ",
  "044": "BS",
  "048": "BH",
  "050": "BD",
  "051": "AM",
  "056": "BE",
  "064": "BT",
  "068": "BO",
  "070": "BA",
  "072": "BW",
  "076": "BR",
  "084": "BZ",
  "090": "SB",
  "096": "BN",
  "100": "BG",
  "104": "MM",
  "108": "BI",
  "112": "BY",
  "116": "KH",
  "120": "CM",
  "124": "CA",
  "140": "CF",
  "144": "LK",
  "148": "TD",
  "152": "CL",
  "156": "CN",
  "158": "TW",
  "170": "CO",
  "178": "CG",
  "180": "CD",
  "188": "CR",
  "191": "HR",
  "192": "CU",
  "196": "CY",
  "203": "CZ",
  "204": "BJ",
  "208": "DK",
  "214": "DO",
  "218": "EC",
  "222": "SV",
  "226": "GQ",
  "231": "ET",
  "232": "ER",
  "233": "EE",
  "238": "FK",
  "242": "FJ",
  "246": "FI",
  "250": "FR",
  "266": "GA",
  "268": "GE",
  "270": "GM",
  "275": "PS",
  "276": "DE",
  "288": "GH",
  "300": "GR",
  "304": "GL",
  "320": "GT",
  "324": "GN",
  "328": "GY",
  "332": "HT",
  "340": "HN",
  "348": "HU",
  "352": "IS",
  "356": "IN",
  "360": "ID",
  "364": "IR",
  "368": "IQ",
  "372": "IE",
  "376": "IL",
  "380": "IT",
  "384": "CI",
  "388": "JM",
  "392": "JP",
  "398": "KZ",
  "400": "JO",
  "404": "KE",
  "408": "KP",
  "410": "KR",
  "414": "KW",
  "417": "KG",
  "418": "LA",
  "422": "LB",
  "426": "LS",
  "428": "LV",
  "430": "LR",
  "434": "LY",
  "440": "LT",
  "442": "LU",
  "450": "MG",
  "454": "MW",
  "458": "MY",
  "466": "ML",
  "470": "MT",
  "478": "MR",
  "484": "MX",
  "492": "MC",
  "496": "MN",
  "498": "MD",
  "499": "ME",
  "504": "MA",
  "508": "MZ",
  "512": "OM",
  "516": "NA",
  "524": "NP",
  "528": "NL",
  "540": "NC",
  "548": "VU",
  "554": "NZ",
  "558": "NI",
  "562": "NE",
  "566": "NG",
  "578": "NO",
  "586": "PK",
  "591": "PA",
  "598": "PG",
  "600": "PY",
  "604": "PE",
  "608": "PH",
  "616": "PL",
  "620": "PT",
  "624": "GW",
  "626": "TL",
  "630": "PR",
  "634": "QA",
  "642": "RO",
  "643": "RU",
  "646": "RW",
  "674": "SM",
  "682": "SA",
  "686": "SN",
  "688": "RS",
  "694": "SL",
  "703": "SK",
  "704": "VN",
  "705": "SI",
  "706": "SO",
  "710": "ZA",
  "716": "ZW",
  "724": "ES",
  "728": "SS",
  "729": "SD",
  "740": "SR",
  "748": "SZ",
  "752": "SE",
  "756": "CH",
  "760": "SY",
  "762": "TJ",
  "764": "TH",
  "768": "TG",
  "780": "TT",
  "784": "AE",
  "788": "TN",
  "792": "TR",
  "795": "TM",
  "800": "UG",
  "804": "UA",
  "807": "MK",
  "818": "EG",
  "826": "GB",
  "834": "TZ",
  "840": "US",
  "854": "BF",
  "858": "UY",
  "860": "UZ",
  "862": "VE",
  "887": "YE",
  "894": "ZM",
  "438": "LI",
  "446": "MO",
  "344": "HK",
  "662": "LC",
  "670": "VC",
  "308": "GD",
  "212": "DM",
  "028": "AG",
  "052": "BB",
  "659": "KN",
  "702": "SG",
  "336": "VA",
  "132": "CV",
  "234": "FO",
  "831": "GG",
  "832": "JE",
  "833": "IM"
};
var ALPHA2_TO_ISO_NUM = Object.fromEntries(
  Object.entries(ISO_NUM_TO_ALPHA2).map(([num, alpha2]) => [alpha2, num])
);
function normalizeIsoAlpha2(code) {
  const upper = (code || "").trim().toUpperCase().replace(/[^A-Z]/g, "");
  if (upper === "UK") return "GB";
  if (upper === "EL") return "GR";
  if (upper === "EN") return "ENG";
  if (upper === "SC" || upper === "SCO") return "SCT";
  if (upper === "WA" || upper === "WAL") return "WLS";
  if (upper === "KS") return "XK";
  return upper;
}

// src/lib/telegramSongParser.ts
var COUNTRY_LOOKUP = [
  // Core Eurovision / StarVision + Europe
  { code: "UA", uk: "\u0423\u043A\u0440\u0430\u0457\u043D\u0430", en: "Ukraine", aliases: ["\u0423\u043A\u0440\u0430\u0438\u043D\u044B", "\u0423\u043A\u0440\u0430\u0438\u043D\u0430", "\u0423\u043A\u0440\u0430\u0457\u043D\u0438", "\u0423\u043A\u0440\u0430\u0457\u043D\u043E\u044E", "\u0423\u043A\u0440\u0430\u0457\u043D\u0456", "\u042E\u043A\u0440\u0435\u0439\u043D"] },
  { code: "TR", uk: "\u0422\u0443\u0440\u0435\u0447\u0447\u0438\u043D\u0430", en: "Turkey", aliases: ["\u0422\u0443\u0440\u0435\u0447\u0447\u0438\u043D\u0438", "\u0422\u0443\u0440\u0435\u0447\u0447\u0438\u043D\u0456", "\u0422\u0443\u0440\u0446\u0438\u044F", "Turkiye", "T\xFCrkiye"] },
  { code: "PL", uk: "\u041F\u043E\u043B\u044C\u0449\u0430", en: "Poland", aliases: ["\u041F\u043E\u043B\u044C\u0449\u0456", "\u041F\u043E\u043B\u044C\u0448\u0430", "\u041F\u043E\u043B\u044C\u0448\u0438"] },
  { code: "IT", uk: "\u0406\u0442\u0430\u043B\u0456\u044F", en: "Italy", aliases: ["\u0406\u0442\u0430\u043B\u0456\u0457", "\u0418\u0442\u0430\u043B\u0438\u044F", "\u0418\u0442\u0430\u043B\u0438\u0438"] },
  { code: "ES", uk: "\u0406\u0441\u043F\u0430\u043D\u0456\u044F", en: "Spain", aliases: ["\u0406\u0441\u043F\u0430\u043D\u0456\u0457", "\u0418\u0441\u043F\u0430\u043D\u0438\u044F", "\u0418\u0441\u043F\u0430\u043D\u0438\u0438"] },
  { code: "FR", uk: "\u0424\u0440\u0430\u043D\u0446\u0456\u044F", en: "France", aliases: ["\u0424\u0440\u0430\u043D\u0446\u0456\u0457", "\u0424\u0440\u0430\u043D\u0446\u0438\u044F", "\u0424\u0440\u0430\u043D\u0446\u0438\u0438"] },
  { code: "DE", uk: "\u041D\u0456\u043C\u0435\u0447\u0447\u0438\u043D\u0430", en: "Germany", aliases: ["\u041D\u0456\u043C\u0435\u0447\u0447\u0438\u043D\u0438", "\u041D\u0456\u043C\u0435\u0447\u0447\u0438\u043D\u0456", "\u0413\u0435\u0440\u043C\u0430\u043D\u0438\u044F", "\u0413\u0435\u0440\u043C\u0430\u043D\u0438\u0438", "Deutschland"] },
  { code: "GB", uk: "\u0412\u0435\u043B\u0438\u043A\u0430 \u0411\u0440\u0438\u0442\u0430\u043D\u0456\u044F", en: "United Kingdom", aliases: ["\u0412\u0435\u043B\u0438\u043A\u043E\u0431\u0440\u0438\u0442\u0430\u043D\u0456\u044F", "\u0412\u0435\u043B\u0438\u043A\u043E\u0457 \u0411\u0440\u0438\u0442\u0430\u043D\u0456\u0457", "\u0411\u0440\u0438\u0442\u0430\u043D\u0456\u044F", "\u0412\u0435\u043B\u0438\u043A\u043E\u0431\u0440\u0438\u0442\u0430\u043D\u0438\u044F", "Great Britain", "Britain", "U.K."] },
  { code: "ENG", uk: "\u0410\u043D\u0433\u043B\u0456\u044F", en: "England", aliases: ["\u0410\u043D\u0433\u043B\u0456\u0457", "\u0410\u043D\u0433\u043B\u0438\u044F", "\u0410\u043D\u0433\u043B\u0438\u0438"] },
  { code: "SCT", uk: "\u0428\u043E\u0442\u043B\u0430\u043D\u0434\u0456\u044F", en: "Scotland", aliases: ["\u0428\u043E\u0442\u043B\u0430\u043D\u0434\u0456\u0457", "\u0428\u043E\u0442\u043B\u0430\u043D\u0434\u0438\u044F"] },
  { code: "WLS", uk: "\u0423\u0435\u043B\u044C\u0441", en: "Wales", aliases: ["\u0412\u0435\u0439\u043B\u0441", "\u0423\u0435\u043B\u044C\u0441\u0443", "\u0423\u044D\u043B\u044C\u0441"] },
  { code: "SE", uk: "\u0428\u0432\u0435\u0446\u0456\u044F", en: "Sweden", aliases: ["\u0428\u0432\u0435\u0446\u0456\u0457", "\u0428\u0432\u0435\u0446\u0438\u044F", "\u0428\u0432\u0435\u0446\u0438\u0438"] },
  { code: "NO", uk: "\u041D\u043E\u0440\u0432\u0435\u0433\u0456\u044F", en: "Norway", aliases: ["\u041D\u043E\u0440\u0432\u0435\u0433\u0456\u0457", "\u041D\u043E\u0440\u0432\u0435\u0433\u0438\u044F", "\u041D\u043E\u0440\u0432\u0435\u0433\u0438\u0438"] },
  { code: "FI", uk: "\u0424\u0456\u043D\u043B\u044F\u043D\u0434\u0456\u044F", en: "Finland", aliases: ["\u0424\u0456\u043D\u043B\u044F\u043D\u0434\u0456\u0457", "\u0424\u0438\u043D\u043B\u044F\u043D\u0434\u0438\u044F", "\u0424\u0438\u043D\u043B\u044F\u043D\u0434\u0438\u0438"] },
  { code: "NL", uk: "\u041D\u0456\u0434\u0435\u0440\u043B\u0430\u043D\u0434\u0438", en: "Netherlands", aliases: ["\u041D\u0456\u0434\u0435\u0440\u043B\u0430\u043D\u0434\u0456\u0432", "\u0413\u043E\u043B\u043B\u0430\u043D\u0434\u0456\u044F", "\u0413\u043E\u043B\u0430\u043D\u0434\u0456\u044F", "\u041D\u0438\u0434\u0435\u0440\u043B\u0430\u043D\u0434\u044B", "\u041D\u0438\u0434\u0435\u0440\u043B\u0430\u043D\u0434\u043E\u0432", "Holland", "The Netherlands"] },
  { code: "GR", uk: "\u0413\u0440\u0435\u0446\u0456\u044F", en: "Greece", aliases: ["\u0413\u0440\u0435\u0446\u0456\u0457", "\u0413\u0440\u0435\u0446\u0438\u044F", "\u0413\u0440\u0435\u0446\u0438\u0438", "Hellas"] },
  { code: "PT", uk: "\u041F\u043E\u0440\u0442\u0443\u0433\u0430\u043B\u0456\u044F", en: "Portugal", aliases: ["\u041F\u043E\u0440\u0442\u0443\u0433\u0430\u043B\u0456\u0457", "\u041F\u043E\u0440\u0442\u0443\u0433\u0430\u043B\u0438\u044F"] },
  { code: "AT", uk: "\u0410\u0432\u0441\u0442\u0440\u0456\u044F", en: "Austria", aliases: ["\u0410\u0432\u0441\u0442\u0440\u0456\u0457", "\u0410\u0432\u0441\u0442\u0440\u0438\u044F"] },
  { code: "CH", uk: "\u0428\u0432\u0435\u0439\u0446\u0430\u0440\u0456\u044F", en: "Switzerland", aliases: ["\u0428\u0432\u0435\u0439\u0446\u0430\u0440\u0456\u0457", "\u0428\u0432\u0435\u0439\u0446\u0430\u0440\u0438\u044F"] },
  { code: "CZ", uk: "\u0427\u0435\u0445\u0456\u044F", en: "Czechia", aliases: ["\u0427\u0435\u0445\u0456\u0457", "\u0427\u0435\u0441\u044C\u043A\u0430 \u0420\u0435\u0441\u043F\u0443\u0431\u043B\u0456\u043A\u0430", "\u0427\u0435\u0445\u0438\u044F", "Czech Republic", "Checkia", "Chechia"] },
  { code: "IE", uk: "\u0406\u0440\u043B\u0430\u043D\u0434\u0456\u044F", en: "Ireland", aliases: ["\u0406\u0440\u043B\u0430\u043D\u0434\u0456\u0457", "\u0418\u0440\u043B\u0430\u043D\u0434\u0438\u044F"] },
  { code: "GE", uk: "\u0413\u0440\u0443\u0437\u0456\u044F", en: "Georgia", aliases: ["\u0413\u0440\u0443\u0437\u0456\u0457", "\u0413\u0440\u0443\u0437\u0438\u044F", "\u0421\u0430\u043A\u0430\u0440\u0442\u0432\u0435\u043B\u043E"] },
  { code: "AM", uk: "\u0412\u0456\u0440\u043C\u0435\u043D\u0456\u044F", en: "Armenia", aliases: ["\u0412\u0456\u0440\u043C\u0435\u043D\u0456\u0457", "\u0410\u0440\u043C\u0435\u043D\u0438\u044F"] },
  { code: "AZ", uk: "\u0410\u0437\u0435\u0440\u0431\u0430\u0439\u0434\u0436\u0430\u043D", en: "Azerbaijan", aliases: ["\u0410\u0437\u0435\u0440\u0431\u0430\u0439\u0434\u0436\u0430\u043D\u0443", "\u0410\u0437\u0435\u0440\u0431\u0430\u0439\u0434\u0436\u0430\u043D\u0456"] },
  { code: "IL", uk: "\u0406\u0437\u0440\u0430\u0457\u043B\u044C", en: "Israel", aliases: ["\u0406\u0437\u0440\u0430\u0457\u043B\u044E", "\u0418\u0437\u0440\u0430\u0438\u043B\u044C"] },
  { code: "HR", uk: "\u0425\u043E\u0440\u0432\u0430\u0442\u0456\u044F", en: "Croatia", aliases: ["\u0425\u043E\u0440\u0432\u0430\u0442\u0456\u0457", "\u0425\u043E\u0440\u0432\u0430\u0442\u0438\u044F"] },
  { code: "RS", uk: "\u0421\u0435\u0440\u0431\u0456\u044F", en: "Serbia", aliases: ["\u0421\u0435\u0440\u0431\u0456\u0457", "\u0421\u0435\u0440\u0431\u0438\u044F"] },
  { code: "RO", uk: "\u0420\u0443\u043C\u0443\u043D\u0456\u044F", en: "Romania", aliases: ["\u0420\u0443\u043C\u0443\u043D\u0456\u0457", "\u0420\u0443\u043C\u044B\u043D\u0438\u044F"] },
  { code: "BG", uk: "\u0411\u043E\u043B\u0433\u0430\u0440\u0456\u044F", en: "Bulgaria", aliases: ["\u0411\u043E\u043B\u0433\u0430\u0440\u0456\u0457", "\u0411\u043E\u043B\u0433\u0430\u0440\u0438\u044F"] },
  { code: "LT", uk: "\u041B\u0438\u0442\u0432\u0430", en: "Lithuania", aliases: ["\u041B\u0438\u0442\u0432\u0438", "\u041B\u0438\u0442\u0432\u0456"] },
  { code: "LV", uk: "\u041B\u0430\u0442\u0432\u0456\u044F", en: "Latvia", aliases: ["\u041B\u0430\u0442\u0432\u0456\u0457", "\u041B\u0430\u0442\u0432\u0438\u044F"] },
  { code: "EE", uk: "\u0415\u0441\u0442\u043E\u043D\u0456\u044F", en: "Estonia", aliases: ["\u0415\u0441\u0442\u043E\u043D\u0456\u0457", "\u042D\u0441\u0442\u043E\u043D\u0438\u044F"] },
  { code: "MD", uk: "\u041C\u043E\u043B\u0434\u043E\u0432\u0430", en: "Moldova", aliases: ["\u041C\u043E\u043B\u0434\u043E\u0432\u0438", "\u041C\u043E\u043B\u0434\u0430\u0432\u0456\u044F", "\u041C\u043E\u043B\u0434\u0430\u0432\u0438\u044F"] },
  { code: "BE", uk: "\u0411\u0435\u043B\u044C\u0433\u0456\u044F", en: "Belgium", aliases: ["\u0411\u0435\u043B\u044C\u0433\u0456\u0457", "\u0411\u0435\u043B\u044C\u0433\u0438\u044F"] },
  { code: "DK", uk: "\u0414\u0430\u043D\u0456\u044F", en: "Denmark", aliases: ["\u0414\u0430\u043D\u0456\u0457", "\u0414\u0430\u043D\u0438\u044F"] },
  { code: "IS", uk: "\u0406\u0441\u043B\u0430\u043D\u0434\u0456\u044F", en: "Iceland", aliases: ["\u0406\u0441\u043B\u0430\u043D\u0434\u0456\u0457", "\u0418\u0441\u043B\u0430\u043D\u0434\u0438\u044F"] },
  { code: "CY", uk: "\u041A\u0456\u043F\u0440", en: "Cyprus", aliases: ["\u041A\u0456\u043F\u0440\u0443", "\u041A\u0438\u043F\u0440"] },
  { code: "MT", uk: "\u041C\u0430\u043B\u044C\u0442\u0430", en: "Malta", aliases: ["\u041C\u0430\u043B\u044C\u0442\u0438", "\u041C\u0430\u043B\u044C\u0442\u044B"] },
  { code: "SI", uk: "\u0421\u043B\u043E\u0432\u0435\u043D\u0456\u044F", en: "Slovenia", aliases: ["\u0421\u043B\u043E\u0432\u0435\u043D\u0456\u0457", "\u0421\u043B\u043E\u0432\u0435\u043D\u0438\u044F"] },
  { code: "SK", uk: "\u0421\u043B\u043E\u0432\u0430\u0447\u0447\u0438\u043D\u0430", en: "Slovakia", aliases: ["\u0421\u043B\u043E\u0432\u0430\u0447\u0447\u0438\u043D\u0438", "\u0421\u043B\u043E\u0432\u0430\u043A\u0438\u044F"] },
  { code: "HU", uk: "\u0423\u0433\u043E\u0440\u0449\u0438\u043D\u0430", en: "Hungary", aliases: ["\u0423\u0433\u043E\u0440\u0449\u0438\u043D\u0438", "\u0412\u0435\u043D\u0433\u0440\u0438\u044F"] },
  { code: "AL", uk: "\u0410\u043B\u0431\u0430\u043D\u0456\u044F", en: "Albania", aliases: ["\u0410\u043B\u0431\u0430\u043D\u0456\u0457", "\u0410\u043B\u0431\u0430\u043D\u0438\u044F"] },
  { code: "ME", uk: "\u0427\u043E\u0440\u043D\u043E\u0433\u043E\u0440\u0456\u044F", en: "Montenegro", aliases: ["\u0427\u043E\u0440\u043D\u043E\u0433\u043E\u0440\u0456\u0457", "\u0427\u0435\u0440\u043D\u043E\u0433\u043E\u0440\u0438\u044F"] },
  { code: "LU", uk: "\u041B\u044E\u043A\u0441\u0435\u043C\u0431\u0443\u0440\u0433", en: "Luxembourg", aliases: ["\u041B\u044E\u043A\u0441\u0435\u043C\u0431\u0443\u0440\u0433\u0443", "\u041B\u044E\u043A\u0441\u0435\u043C\u0431\u0443\u0440\u0433\u0430"] },
  { code: "LI", uk: "\u041B\u0456\u0445\u0442\u0435\u043D\u0448\u0442\u0435\u0439\u043D", en: "Liechtenstein", aliases: ["\u041B\u0456\u0445\u0442\u0435\u043D\u0448\u0442\u0435\u0439\u043D\u0443", "\u041B\u0438\u0445\u0442\u0435\u043D\u0448\u0442\u0435\u0439\u043D", "Lieghtenstein", "Lichtenstein"] },
  { code: "SM", uk: "\u0421\u0430\u043D-\u041C\u0430\u0440\u0438\u043D\u043E", en: "San Marino", aliases: ["\u0421\u0430\u043D \u041C\u0430\u0440\u0438\u043D\u043E"] },
  { code: "MK", uk: "\u041F\u0456\u0432\u043D\u0456\u0447\u043D\u0430 \u041C\u0430\u043A\u0435\u0434\u043E\u043D\u0456\u044F", en: "North Macedonia", aliases: ["\u041C\u0430\u043A\u0435\u0434\u043E\u043D\u0456\u044F", "\u041F\u0456\u0432\u043D\u0456\u0447\u043D\u043E\u0457 \u041C\u0430\u043A\u0435\u0434\u043E\u043D\u0456\u0457", "\u041C\u0430\u043A\u0435\u0434\u043E\u043D\u0456\u0457", "Macedonia", "\u0421\u0435\u0432\u0435\u0440\u043D\u0430\u044F \u041C\u0430\u043A\u0435\u0434\u043E\u043D\u0438\u044F"] },
  { code: "BA", uk: "\u0411\u043E\u0441\u043D\u0456\u044F \u0456 \u0413\u0435\u0440\u0446\u0435\u0433\u043E\u0432\u0438\u043D\u0430", en: "Bosnia and Herzegovina", aliases: ["\u0411\u043E\u0441\u043D\u0456\u044F", "\u0411\u043E\u0441\u043D\u0456\u044F \u0442\u0430 \u0413\u0435\u0440\u0446\u0435\u0433\u043E\u0432\u0438\u043D\u0430", "Bosnia", "\u0411\u043E\u0441\u043D\u0438\u044F"] },
  { code: "MC", uk: "\u041C\u043E\u043D\u0430\u043A\u043E", en: "Monaco", aliases: ["\u041C\u043E\u043D\u0430\u043A\u043E"] },
  { code: "AD", uk: "\u0410\u043D\u0434\u043E\u0440\u0440\u0430", en: "Andorra", aliases: ["\u0410\u043D\u0434\u043E\u0440\u0440\u0438", "\u0410\u043D\u0434\u043E\u0440\u0440\u044B", "\u0410\u043D\u0434\u043E\u0440\u0430"] },
  { code: "VA", uk: "\u0412\u0430\u0442\u0438\u043A\u0430\u043D", en: "Vatican City", aliases: ["Vatican", "Holy See"] },
  { code: "XK", uk: "\u041A\u043E\u0441\u043E\u0432\u043E", en: "Kosovo", aliases: ["\u041A\u043E\u0441\u043E\u0432\u0430"] },
  { code: "GG", uk: "\u0413\u0435\u0440\u043D\u0441\u0456", en: "Guernsey", aliases: ["\u0413\u0435\u0440\u043D\u0441\u0438", "\u041E\u0441\u0442\u0440\u0456\u0432 \u0413\u0435\u0440\u043D\u0441\u0456"] },
  { code: "JE", uk: "\u0414\u0436\u0435\u0440\u0441\u0456", en: "Jersey", aliases: ["\u0414\u0436\u0435\u0440\u0441\u0438", "\u041E\u0441\u0442\u0440\u0456\u0432 \u0414\u0436\u0435\u0440\u0441\u0456"] },
  { code: "IM", uk: "\u041E\u0441\u0442\u0440\u0456\u0432 \u041C\u0435\u043D", en: "Isle of Man", aliases: ["\u041E. \u041C\u0435\u043D"] },
  { code: "FO", uk: "\u0424\u0430\u0440\u0435\u0440\u0441\u044C\u043A\u0456 \u043E\u0441\u0442\u0440\u043E\u0432\u0438", en: "Faroe Islands", aliases: ["\u0424\u0430\u0440\u0435\u0440\u0438"] },
  { code: "GI", uk: "\u0413\u0456\u0431\u0440\u0430\u043B\u0442\u0430\u0440", en: "Gibraltar", aliases: ["\u0413\u0438\u0431\u0440\u0430\u043B\u0442\u0430\u0440"] },
  { code: "GL", uk: "\u0413\u0440\u0435\u043D\u043B\u0430\u043D\u0434\u0456\u044F", en: "Greenland", aliases: ["\u0413\u0440\u0435\u043D\u043B\u0430\u043D\u0434\u0438\u044F"] },
  { code: "BY", uk: "\u0411\u0456\u043B\u043E\u0440\u0443\u0441\u044C", en: "Belarus", aliases: ["\u0411\u0456\u043B\u043E\u0440\u0443\u0441\u0456", "\u0411\u0456\u043B\u043E\u0440\u0443\u0441\u0456\u044F", "\u0411\u0435\u043B\u0430\u0440\u0443\u0441\u044C"] },
  { code: "RU", uk: "\u0420\u043E\u0441\u0456\u044F", en: "Russia", aliases: ["\u0420\u043E\u0441\u0456\u0457", "\u0420\u043E\u0441\u0441\u0438\u044F"] },
  // Americas & Caribbean
  { code: "US", uk: "\u0421\u0428\u0410", en: "United States", aliases: ["\u0421\u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0456 \u0428\u0442\u0430\u0442\u0438", "\u0421.\u0428.\u0410.", "USA", "America", "\u0410\u043C\u0435\u0440\u0438\u043A\u0430", "United States of America"] },
  { code: "CA", uk: "\u041A\u0430\u043D\u0430\u0434\u0430", en: "Canada", aliases: ["\u041A\u0430\u043D\u0430\u0434\u0438", "\u041A\u0430\u043D\u0430\u0434\u044B"] },
  { code: "MX", uk: "\u041C\u0435\u043A\u0441\u0438\u043A\u0430", en: "Mexico", aliases: ["\u041C\u0435\u043A\u0441\u0438\u043A\u0438", "\u041C\u0435\u043A\u0441\u0438\u043A\u0438"] },
  { code: "CR", uk: "\u041A\u043E\u0441\u0442\u0430-\u0420\u0438\u043A\u0430", en: "Costa Rica", aliases: ["\u041A\u043E\u0441\u0442\u0430-\u0420\u0456\u043A\u0430", "\u041A\u043E\u0441\u0442\u0430-\u0420\u0456\u043A\u043E", "\u041A\u043E\u0441\u0442\u0430 \u0420\u0456\u043A\u043E", "\u041A\u043E\u0441\u0442\u0430 \u0420\u0438\u043A\u0430", "\u041A\u043E\u0441\u0442\u0430 \u0420\u0438\u043A\u043E", "\u041A\u043E\u0441\u0442\u0430-\u0420\u0438\u043A\u0438", "Costarico", "Costarica"] },
  { code: "LC", uk: "\u0421\u0435\u043D\u0442-\u041B\u044E\u0441\u0456\u044F", en: "Saint Lucia", aliases: ["\u0421\u0435\u043D\u0442 \u041B\u044E\u0441\u0456\u044F", "\u0421\u0435\u043D\u0442-\u041B\u044E\u0441\u0456\u0457", "\u0421\u0435\u043D\u0442-\u041B\u044E\u0441\u0438\u044F", "St Lucia", "St. Lucia", "Sanit Lucia", "Sanita Lucia"] },
  { code: "PR", uk: "\u041F\u0443\u0435\u0440\u0442\u043E-\u0420\u0438\u043A\u043E", en: "Puerto Rico", aliases: ["\u041F\u0443\u0435\u0440\u0442\u043E-\u0420\u0456\u043A\u043E", "\u041F\u0443\u0435\u0440\u0442\u043E \u0420\u0438\u043A\u043E", "\u041F\u0443\u044D\u0440\u0442\u043E-\u0420\u0438\u043A\u043E"] },
  { code: "CU", uk: "\u041A\u0443\u0431\u0430", en: "Cuba", aliases: ["\u041A\u0443\u0431\u0438", "\u041A\u0443\u0431\u044B"] },
  { code: "DO", uk: "\u0414\u043E\u043C\u0456\u043D\u0456\u043A\u0430\u043D\u0441\u044C\u043A\u0430 \u0420\u0435\u0441\u043F\u0443\u0431\u043B\u0456\u043A\u0430", en: "Dominican Republic", aliases: ["\u0414\u043E\u043C\u0456\u043D\u0456\u043A\u0430\u043D\u0430", "\u0414\u043E\u043C\u0438\u043D\u0438\u043A\u0430\u043D\u0430"] },
  { code: "JM", uk: "\u042F\u043C\u0430\u0439\u043A\u0430", en: "Jamaica", aliases: ["\u042F\u043C\u0430\u0439\u043A\u0438"] },
  { code: "HT", uk: "\u0413\u0430\u0457\u0442\u0456", en: "Haiti", aliases: ["\u0413\u0430\u0438\u0442\u0438"] },
  { code: "BS", uk: "\u0411\u0430\u0433\u0430\u043C\u0441\u044C\u043A\u0456 \u041E\u0441\u0442\u0440\u043E\u0432\u0438", en: "Bahamas", aliases: ["\u0411\u0430\u0433\u0430\u043C\u0438", "The Bahamas"] },
  { code: "BB", uk: "\u0411\u0430\u0440\u0431\u0430\u0434\u043E\u0441", en: "Barbados" },
  { code: "TT", uk: "\u0422\u0440\u0438\u043D\u0456\u0434\u0430\u0434 \u0456 \u0422\u043E\u0431\u0430\u0433\u043E", en: "Trinidad and Tobago", aliases: ["\u0422\u0440\u0438\u043D\u0456\u0434\u0430\u0434"] },
  { code: "AG", uk: "\u0410\u043D\u0442\u0438\u0433\u0443\u0430 \u0456 \u0411\u0430\u0440\u0431\u0443\u0434\u0430", en: "Antigua and Barbuda" },
  { code: "DM", uk: "\u0414\u043E\u043C\u0456\u043D\u0456\u043A\u0430", en: "Dominica" },
  { code: "GD", uk: "\u0413\u0440\u0435\u043D\u0430\u0434\u0430", en: "Grenada" },
  { code: "KN", uk: "\u0421\u0435\u043D\u0442-\u041A\u0456\u0442\u0442\u0441 \u0456 \u041D\u0435\u0432\u0456\u0441", en: "Saint Kitts and Nevis" },
  { code: "VC", uk: "\u0421\u0435\u043D\u0442-\u0412\u0456\u043D\u0441\u0435\u043D\u0442 \u0456 \u0413\u0440\u0435\u043D\u0430\u0434\u0438\u043D\u0438", en: "Saint Vincent and the Grenadines" },
  { code: "BZ", uk: "\u0411\u0435\u043B\u0456\u0437", en: "Belize", aliases: ["\u0411\u0435\u043B\u0438\u0437"] },
  { code: "GT", uk: "\u0413\u0432\u0430\u0442\u0435\u043C\u0430\u043B\u0430", en: "Guatemala", aliases: ["\u0413\u0432\u0430\u0442\u0435\u043C\u0430\u043B\u0438"] },
  { code: "HN", uk: "\u0413\u043E\u043D\u0434\u0443\u0440\u0430\u0441", en: "Honduras" },
  { code: "SV", uk: "\u0421\u0430\u043B\u044C\u0432\u0430\u0434\u043E\u0440", en: "El Salvador" },
  { code: "NI", uk: "\u041D\u0456\u043A\u0430\u0440\u0430\u0433\u0443\u0430", en: "Nicaragua", aliases: ["\u041D\u0438\u043A\u0430\u0440\u0430\u0433\u0443\u0430"] },
  { code: "PA", uk: "\u041F\u0430\u043D\u0430\u043C\u0430", en: "Panama", aliases: ["\u041F\u0430\u043D\u0430\u043C\u0438"] },
  { code: "BR", uk: "\u0411\u0440\u0430\u0437\u0438\u043B\u0456\u044F", en: "Brazil", aliases: ["\u0411\u0440\u0430\u0437\u0438\u043B\u0456\u0457", "\u0411\u0440\u0430\u0437\u0438\u043B\u0438\u044F"] },
  { code: "AR", uk: "\u0410\u0440\u0433\u0435\u043D\u0442\u0438\u043D\u0430", en: "Argentina", aliases: ["\u0410\u0440\u0433\u0435\u043D\u0442\u0438\u043D\u0438", "\u0410\u0440\u0433\u0435\u043D\u0442\u0438\u043D\u044B"] },
  { code: "CO", uk: "\u041A\u043E\u043B\u0443\u043C\u0431\u0456\u044F", en: "Colombia", aliases: ["\u041A\u043E\u043B\u0443\u043C\u0431\u0456\u0457", "\u041A\u043E\u043B\u0443\u043C\u0431\u0438\u044F"] },
  { code: "CL", uk: "\u0427\u0438\u043B\u0456", en: "Chile", aliases: ["\u0427\u0438\u043B\u0438"] },
  { code: "PE", uk: "\u041F\u0435\u0440\u0443", en: "Peru" },
  { code: "VE", uk: "\u0412\u0435\u043D\u0435\u0441\u0443\u0435\u043B\u0430", en: "Venezuela", aliases: ["\u0412\u0435\u043D\u0435\u0441\u0443\u0435\u043B\u0438"] },
  { code: "EC", uk: "\u0415\u043A\u0432\u0430\u0434\u043E\u0440", en: "Ecuador", aliases: ["\u042D\u043A\u0432\u0430\u0434\u043E\u0440"] },
  { code: "BO", uk: "\u0411\u043E\u043B\u0456\u0432\u0456\u044F", en: "Bolivia", aliases: ["\u0411\u043E\u043B\u0438\u0432\u0438\u044F"] },
  { code: "PY", uk: "\u041F\u0430\u0440\u0430\u0433\u0432\u0430\u0439", en: "Paraguay" },
  { code: "UY", uk: "\u0423\u0440\u0443\u0433\u0432\u0430\u0439", en: "Uruguay" },
  { code: "GY", uk: "\u0413\u0430\u044F\u043D\u0430", en: "Guyana", aliases: ["\u0413\u0430\u0439\u0430\u043D\u0430"] },
  { code: "SR", uk: "\u0421\u0443\u0440\u0438\u043D\u0430\u043C", en: "Suriname" },
  { code: "GF", uk: "\u0424\u0440\u0430\u043D\u0446\u0443\u0437\u044C\u043A\u0430 \u0413\u0432\u0456\u0430\u043D\u0430", en: "French Guiana", aliases: ["\u0413\u0432\u0456\u0430\u043D\u0430"] },
  { code: "AW", uk: "\u0410\u0440\u0443\u0431\u0430", en: "Aruba" },
  // Asia & Middle East
  { code: "VN", uk: "\u0412'\u0454\u0442\u043D\u0430\u043C", en: "Vietnam", aliases: ["\u0412'\u0454\u0442\u043D\u0430\u043C\u0443", "\u0412\u0454\u0442\u043D\u0430\u043C", "\u0412\u044C\u0435\u0442\u043D\u0430\u043C", "Viet Nam"] },
  { code: "JP", uk: "\u042F\u043F\u043E\u043D\u0456\u044F", en: "Japan", aliases: ["\u042F\u043F\u043E\u043D\u0456\u0457", "\u042F\u043F\u043E\u043D\u0438\u044F"] },
  { code: "KR", uk: "\u041F\u0456\u0432\u0434\u0435\u043D\u043D\u0430 \u041A\u043E\u0440\u0435\u044F", en: "South Korea", aliases: ["\u041F\u0456\u0432\u0434\u0435\u043D\u043D\u043E\u0457 \u041A\u043E\u0440\u0435\u0457", "\u041A\u043E\u0440\u0435\u044F", "\u041F\u0434. \u041A\u043E\u0440\u0435\u044F", "\u042E\u0436\u043D\u0430\u044F \u041A\u043E\u0440\u0435\u044F", "Republic of Korea", "Korea"] },
  { code: "KP", uk: "\u041F\u0456\u0432\u043D\u0456\u0447\u043D\u0430 \u041A\u043E\u0440\u0435\u044F", en: "North Korea", aliases: ["\u041A\u041D\u0414\u0420", "\u0421\u0435\u0432\u0435\u0440\u043D\u0430\u044F \u041A\u043E\u0440\u0435\u044F"] },
  { code: "CN", uk: "\u041A\u0438\u0442\u0430\u0439", en: "China", aliases: ["\u041A\u0438\u0442\u0430\u044E", "\u041A\u0438\u0442\u0430\u044F", "\u041A\u041D\u0420"] },
  { code: "TW", uk: "\u0422\u0430\u0439\u0432\u0430\u043D\u044C", en: "Taiwan", aliases: ["\u0422\u0430\u0439\u0432\u0430\u043D\u044E"] },
  { code: "HK", uk: "\u0413\u043E\u043D\u043A\u043E\u043D\u0433", en: "Hong Kong", aliases: ["\u0413\u043E\u043D\u043A\u043E\u043D\u0433\u0443"] },
  { code: "MO", uk: "\u041C\u0430\u043A\u0430\u043E", en: "Macao", aliases: ["\u041C\u0430\u043A\u0430\u0443", "Macau"] },
  { code: "TH", uk: "\u0422\u0430\u0457\u043B\u0430\u043D\u0434", en: "Thailand", aliases: ["\u0422\u0430\u0457\u043B\u0430\u043D\u0434\u0443", "\u0422\u0430\u0439\u043B\u0430\u043D\u0434", "\u0422\u0430\u0438\u043B\u0430\u043D\u0434"] },
  { code: "ID", uk: "\u0406\u043D\u0434\u043E\u043D\u0435\u0437\u0456\u044F", en: "Indonesia", aliases: ["\u0406\u043D\u0434\u043E\u043D\u0435\u0437\u0456\u0457", "\u0418\u043D\u0434\u043E\u043D\u0435\u0437\u0438\u044F"] },
  { code: "PH", uk: "\u0424\u0456\u043B\u0456\u043F\u043F\u0456\u043D\u0438", en: "Philippines", aliases: ["\u0424\u0456\u043B\u0456\u043F\u043F\u0456\u043D", "\u0424\u0438\u043B\u0438\u043F\u043F\u0438\u043D\u044B"] },
  { code: "MY", uk: "\u041C\u0430\u043B\u0430\u0439\u0437\u0456\u044F", en: "Malaysia", aliases: ["\u041C\u0430\u043B\u0430\u0439\u0437\u0456\u0457", "\u041C\u0430\u043B\u0430\u0439\u0437\u0438\u044F"] },
  { code: "SG", uk: "\u0421\u0456\u043D\u0433\u0430\u043F\u0443\u0440", en: "Singapore", aliases: ["\u0421\u0456\u043D\u0433\u0430\u043F\u0443\u0440\u0443", "\u0421\u0438\u043D\u0433\u0430\u043F\u0443\u0440"] },
  { code: "BN", uk: "\u0411\u0440\u0443\u043D\u0435\u0439", en: "Brunei", aliases: ["\u0411\u0440\u0443\u043D\u0435\u044E", "Brunei Darussalam"] },
  { code: "LA", uk: "\u041B\u0430\u043E\u0441", en: "Laos", aliases: ["\u041B\u0430\u043E\u0441\u0443"] },
  { code: "KH", uk: "\u041A\u0430\u043C\u0431\u043E\u0434\u0436\u0430", en: "Cambodia", aliases: ["\u041A\u0430\u043C\u0431\u043E\u0434\u0436\u0456"] },
  { code: "MM", uk: "\u041C'\u044F\u043D\u043C\u0430", en: "Myanmar", aliases: ["\u0411\u0456\u0440\u043C\u0430", "\u041C\u044F\u043D\u043C\u0430", "Burma"] },
  { code: "TL", uk: "\u0421\u0445\u0456\u0434\u043D\u0438\u0439 \u0422\u0438\u043C\u043E\u0440", en: "Timor-Leste", aliases: ["\u0422\u0438\u043C\u043E\u0440", "East Timor"] },
  { code: "IN", uk: "\u0406\u043D\u0434\u0456\u044F", en: "India", aliases: ["\u0406\u043D\u0434\u0456\u0457", "\u0418\u043D\u0434\u0438\u044F"] },
  { code: "PK", uk: "\u041F\u0430\u043A\u0438\u0441\u0442\u0430\u043D", en: "Pakistan", aliases: ["\u041F\u0430\u043A\u0438\u0441\u0442\u0430\u043D\u0443"] },
  { code: "BD", uk: "\u0411\u0430\u043D\u0433\u043B\u0430\u0434\u0435\u0448", en: "Bangladesh" },
  { code: "LK", uk: "\u0428\u0440\u0456-\u041B\u0430\u043D\u043A\u0430", en: "Sri Lanka", aliases: ["\u0428\u0440\u0456 \u041B\u0430\u043D\u043A\u0430"] },
  { code: "NP", uk: "\u041D\u0435\u043F\u0430\u043B", en: "Nepal", aliases: ["\u041D\u0435\u043F\u0430\u043B\u0443"] },
  { code: "BT", uk: "\u0411\u0443\u0442\u0430\u043D", en: "Bhutan" },
  { code: "MV", uk: "\u041C\u0430\u043B\u044C\u0434\u0456\u0432\u0438", en: "Maldives", aliases: ["\u041C\u0430\u043B\u044C\u0434\u0438\u0432\u044B"] },
  { code: "MN", uk: "\u041C\u043E\u043D\u0433\u043E\u043B\u0456\u044F", en: "Mongolia", aliases: ["\u041C\u043E\u043D\u0433\u043E\u043B\u0456\u0457", "\u041C\u043E\u043D\u0433\u043E\u043B\u0438\u044F"] },
  { code: "KZ", uk: "\u041A\u0430\u0437\u0430\u0445\u0441\u0442\u0430\u043D", en: "Kazakhstan", aliases: ["\u041A\u0430\u0437\u0430\u0445\u0441\u0442\u0430\u043D\u0443"] },
  { code: "UZ", uk: "\u0423\u0437\u0431\u0435\u043A\u0438\u0441\u0442\u0430\u043D", en: "Uzbekistan", aliases: ["\u0423\u0437\u0431\u0435\u043A\u0438\u0441\u0442\u0430\u043D\u0443"] },
  { code: "KG", uk: "\u041A\u0438\u0440\u0433\u0438\u0437\u0441\u0442\u0430\u043D", en: "Kyrgyzstan", aliases: ["\u041A\u0438\u0440\u0433\u0438\u0437\u0441\u0442\u0430\u043D\u0443", "\u041A\u0438\u0440\u0433\u0438\u0437\u0456\u044F", "\u041A\u044B\u0440\u0433\u044B\u0437\u0441\u0442\u0430\u043D"] },
  { code: "TJ", uk: "\u0422\u0430\u0434\u0436\u0438\u043A\u0438\u0441\u0442\u0430\u043D", en: "Tajikistan", aliases: ["\u0422\u0430\u0434\u0436\u0438\u043A\u0438\u0441\u0442\u0430\u043D\u0443"] },
  { code: "TM", uk: "\u0422\u0443\u0440\u043A\u043C\u0435\u043D\u0456\u0441\u0442\u0430\u043D", en: "Turkmenistan", aliases: ["\u0422\u0443\u0440\u043A\u043C\u0435\u043D\u0456\u0441\u0442\u0430\u043D\u0443", "\u0422\u0443\u0440\u043A\u043C\u0435\u043D\u0438\u0441\u0442\u0430\u043D"] },
  { code: "AF", uk: "\u0410\u0444\u0433\u0430\u043D\u0456\u0441\u0442\u0430\u043D", en: "Afghanistan", aliases: ["\u0410\u0444\u0433\u0430\u043D\u0438\u0441\u0442\u0430\u043D"] },
  { code: "IR", uk: "\u0406\u0440\u0430\u043D", en: "Iran", aliases: ["\u0406\u0440\u0430\u043D\u0443", "\u0418\u0440\u0430\u043D"] },
  { code: "IQ", uk: "\u0406\u0440\u0430\u043A", en: "Iraq", aliases: ["\u0406\u0440\u0430\u043A\u0443", "\u0418\u0440\u0430\u043A"] },
  { code: "LB", uk: "\u041B\u0456\u0432\u0430\u043D", en: "Lebanon", aliases: ["\u041B\u0456\u0432\u0430\u043D\u0443", "\u041B\u0438\u0432\u0430\u043D"] },
  { code: "JO", uk: "\u0419\u043E\u0440\u0434\u0430\u043D\u0456\u044F", en: "Jordan", aliases: ["\u0418\u043E\u0440\u0434\u0430\u043D\u0438\u044F"] },
  { code: "SY", uk: "\u0421\u0438\u0440\u0456\u044F", en: "Syria", aliases: ["\u0421\u0438\u0440\u0438\u044F"] },
  { code: "PS", uk: "\u041F\u0430\u043B\u0435\u0441\u0442\u0438\u043D\u0430", en: "Palestine", aliases: ["\u041F\u0430\u043B\u0435\u0441\u0442\u0438\u043D\u0438"] },
  { code: "SA", uk: "\u0421\u0430\u0443\u0434\u0456\u0432\u0441\u044C\u043A\u0430 \u0410\u0440\u0430\u0432\u0456\u044F", en: "Saudi Arabia", aliases: ["\u0421\u0430\u0443\u0434\u043E\u0432\u0441\u043A\u0430\u044F \u0410\u0440\u0430\u0432\u0438\u044F"] },
  { code: "AE", uk: "\u041E\u0410\u0415", en: "United Arab Emirates", aliases: ["\u0410\u0440\u0430\u0431\u0441\u044C\u043A\u0456 \u0415\u043C\u0456\u0440\u0430\u0442\u0438", "\u0415\u043C\u0456\u0440\u0430\u0442\u0438", "UAE", "Emirates"] },
  { code: "QA", uk: "\u041A\u0430\u0442\u0430\u0440", en: "Qatar", aliases: ["\u041A\u0430\u0442\u0430\u0440\u0443"] },
  { code: "KW", uk: "\u041A\u0443\u0432\u0435\u0439\u0442", en: "Kuwait" },
  { code: "BH", uk: "\u0411\u0430\u0445\u0440\u0435\u0439\u043D", en: "Bahrain" },
  { code: "OM", uk: "\u041E\u043C\u0430\u043D", en: "Oman", aliases: ["\u041E\u043C\u0430\u043D\u0443"] },
  { code: "YE", uk: "\u0404\u043C\u0435\u043D", en: "Yemen", aliases: ["\u0419\u0435\u043C\u0435\u043D"] },
  // Oceania
  { code: "AU", uk: "\u0410\u0432\u0441\u0442\u0440\u0430\u043B\u0456\u044F", en: "Australia", aliases: ["\u0410\u0432\u0441\u0442\u0440\u0430\u043B\u0456\u0457", "\u0410\u0432\u0441\u0442\u0440\u0430\u043B\u0438\u044F"] },
  { code: "NZ", uk: "\u041D\u043E\u0432\u0430 \u0417\u0435\u043B\u0430\u043D\u0434\u0456\u044F", en: "New Zealand", aliases: ["\u041D\u043E\u0432\u043E\u0457 \u0417\u0435\u043B\u0430\u043D\u0434\u0456\u0457", "\u041D\u043E\u0432\u0430\u044F \u0417\u0435\u043B\u0430\u043D\u0434\u0438\u044F"] },
  { code: "FJ", uk: "\u0424\u0456\u0434\u0436\u0456", en: "Fiji", aliases: ["\u0424\u0438\u0434\u0436\u0438"] },
  { code: "PG", uk: "\u041F\u0430\u043F\u0443\u0430 \u041D\u043E\u0432\u0430 \u0413\u0432\u0456\u043D\u0435\u044F", en: "Papua New Guinea" },
  { code: "WS", uk: "\u0421\u0430\u043C\u043E\u0430", en: "Samoa" },
  { code: "TO", uk: "\u0422\u043E\u043D\u0433\u0430", en: "Tonga" },
  { code: "VU", uk: "\u0412\u0430\u043D\u0443\u0430\u0442\u0443", en: "Vanuatu" },
  { code: "SB", uk: "\u0421\u043E\u043B\u043E\u043C\u043E\u043D\u043E\u0432\u0456 \u041E\u0441\u0442\u0440\u043E\u0432\u0438", en: "Solomon Islands" },
  // Africa
  { code: "EG", uk: "\u0404\u0433\u0438\u043F\u0435\u0442", en: "Egypt", aliases: ["\u0404\u0433\u0438\u043F\u0442\u0443", "\u0415\u0433\u0438\u043F\u0435\u0442"] },
  { code: "MA", uk: "\u041C\u0430\u0440\u043E\u043A\u043A\u043E", en: "Morocco", aliases: ["\u041C\u0430\u0440\u043E\u043A\u043E"] },
  { code: "TN", uk: "\u0422\u0443\u043D\u0456\u0441", en: "Tunisia", aliases: ["\u0422\u0443\u043D\u0456\u0441\u0443", "\u0422\u0443\u043D\u0438\u0441"] },
  { code: "DZ", uk: "\u0410\u043B\u0436\u0438\u0440", en: "Algeria", aliases: ["\u0410\u043B\u0436\u0438\u0440\u0443"] },
  { code: "LY", uk: "\u041B\u0456\u0432\u0456\u044F", en: "Libya", aliases: ["\u041B\u0438\u0432\u0438\u044F"] },
  { code: "NG", uk: "\u041D\u0456\u0433\u0435\u0440\u0456\u044F", en: "Nigeria", aliases: ["\u041D\u0456\u0433\u0435\u0440\u0456\u0457", "\u041D\u0438\u0433\u0435\u0440\u0438\u044F"] },
  { code: "ZA", uk: "\u041F\u0410\u0420", en: "South Africa", aliases: ["\u041F\u0456\u0432\u0434\u0435\u043D\u043D\u0430 \u0410\u0444\u0440\u0438\u043A\u0430", "\u041F\u0456\u0432\u0434\u0435\u043D\u043D\u043E-\u0410\u0444\u0440\u0438\u043A\u0430\u043D\u0441\u044C\u043A\u0430 \u0420\u0435\u0441\u043F\u0443\u0431\u043B\u0456\u043A\u0430", "\u042E\u0410\u0420"] },
  { code: "KE", uk: "\u041A\u0435\u043D\u0456\u044F", en: "Kenya", aliases: ["\u041A\u0435\u043D\u0438\u044F"] },
  { code: "ET", uk: "\u0415\u0444\u0456\u043E\u043F\u0456\u044F", en: "Ethiopia", aliases: ["\u042D\u0444\u0438\u043E\u043F\u0438\u044F"] },
  { code: "GH", uk: "\u0413\u0430\u043D\u0430", en: "Ghana", aliases: ["\u0413\u0430\u043D\u0430"] },
  { code: "CI", uk: "\u041A\u043E\u0442-\u0434'\u0406\u0432\u0443\u0430\u0440", en: "Cote d'Ivoire", aliases: ["\u041A\u043E\u0442 \u0434\u0406\u0432\u0443\u0430\u0440", "C\xF4te d'Ivoire", "Ivory Coast"] },
  { code: "SN", uk: "\u0421\u0435\u043D\u0435\u0433\u0430\u043B", en: "Senegal", aliases: ["\u0421\u0435\u043D\u0435\u0433\u0430\u043B\u0443"] },
  { code: "CM", uk: "\u041A\u0430\u043C\u0435\u0440\u0443\u043D", en: "Cameroon" },
  { code: "TZ", uk: "\u0422\u0430\u043D\u0437\u0430\u043D\u0456\u044F", en: "Tanzania" },
  { code: "UG", uk: "\u0423\u0433\u0430\u043D\u0434\u0430", en: "Uganda" },
  { code: "AO", uk: "\u0410\u043D\u0433\u043E\u043B\u0430", en: "Angola" },
  { code: "MZ", uk: "\u041C\u043E\u0437\u0430\u043C\u0431\u0456\u043A", en: "Mozambique" },
  { code: "MG", uk: "\u041C\u0430\u0434\u0430\u0433\u0430\u0441\u043A\u0430\u0440", en: "Madagascar" },
  { code: "MU", uk: "\u041C\u0430\u0432\u0440\u0438\u043A\u0456\u0439", en: "Mauritius" },
  { code: "SC", uk: "\u0421\u0435\u0439\u0448\u0435\u043B\u044C\u0441\u044C\u043A\u0456 \u041E\u0441\u0442\u0440\u043E\u0432\u0438", en: "Seychelles", aliases: ["\u0421\u0435\u0439\u0448\u0435\u043B\u0438"] },
  { code: "CV", uk: "\u041A\u0430\u0431\u043E-\u0412\u0435\u0440\u0434\u0435", en: "Cape Verde", aliases: ["Cabo Verde"] },
  { code: "ZW", uk: "\u0417\u0456\u043C\u0431\u0430\u0431\u0432\u0435", en: "Zimbabwe" },
  { code: "ZM", uk: "\u0417\u0430\u043C\u0431\u0456\u044F", en: "Zambia" },
  { code: "BW", uk: "\u0411\u043E\u0442\u0441\u0432\u0430\u043D\u0430", en: "Botswana" },
  { code: "NA", uk: "\u041D\u0430\u043C\u0456\u0431\u0456\u044F", en: "Namibia" },
  { code: "SD", uk: "\u0421\u0443\u0434\u0430\u043D", en: "Sudan" },
  { code: "SS", uk: "\u041F\u0456\u0432\u0434\u0435\u043D\u043D\u0438\u0439 \u0421\u0443\u0434\u0430\u043D", en: "South Sudan" },
  { code: "SO", uk: "\u0421\u043E\u043C\u0430\u043B\u0456", en: "Somalia" },
  { code: "RW", uk: "\u0420\u0443\u0430\u043D\u0434\u0430", en: "Rwanda" },
  { code: "ML", uk: "\u041C\u0430\u043B\u0456", en: "Mali", aliases: ["\u041C\u0430\u043B\u0438"] },
  { code: "TD", uk: "\u0427\u0430\u0434", en: "Chad" },
  { code: "CD", uk: "\u0414\u0420 \u041A\u043E\u043D\u0433\u043E", en: "DR Congo", aliases: ["\u041A\u043E\u043D\u0433\u043E", "Democratic Republic of the Congo"] },
  { code: "CG", uk: "\u0420\u0435\u0441\u043F\u0443\u0431\u043B\u0456\u043A\u0430 \u041A\u043E\u043D\u0433\u043E", en: "Republic of the Congo" }
];
var BY_CODE = new Map(
  COUNTRY_LOOKUP.map((c) => [c.code.toUpperCase(), c])
);
var SUBDIVISION_FLAG_REGEX = /\u{1F3F4}([\u{E0061}-\u{E007A}]{2,6})\u{E007F}/u;
var REGIONAL_PAIR_REGEX = /[\u{1F1E6}-\u{1F1FF}]{2}/u;
function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function normalizeForCountrySearch(raw) {
  return raw.toLowerCase().replace(/[’`ʼ]/g, "'").replace(/[\u00A0\u200B-\u200D]/g, " ");
}
var CASE_SENSITIVE_TERMS = /* @__PURE__ */ new Set(["\u041F\u0410\u0420", "\u042E\u0410\u0420", "\u041C\u0430\u043B\u0456", "\u041C\u0430\u043B\u0438", "\u041E\u043C\u0430\u043D", "\u0427\u0430\u0434", "\u041F\u0435\u0440\u0443"]);
var COMPILED_ALIAS_RULES = (() => {
  const rows = [];
  for (const entry of COUNTRY_LOOKUP) {
    const terms = [entry.uk, entry.en, ...entry.aliases || []];
    for (const raw of terms) {
      const cleanRaw = raw.replace(/[’`ʼ]/g, "'").replace(/[\u00A0\u200B-\u200D]/g, " ").trim();
      const term = normalizeForCountrySearch(raw).trim();
      if (term.length < 3) continue;
      rows.push({
        entry,
        rawTerm: cleanRaw,
        term,
        caseSensitive: CASE_SENSITIVE_TERMS.has(cleanRaw)
      });
    }
  }
  rows.sort((a, b) => b.term.length - a.term.length);
  return rows.map((r) => ({
    entry: r.entry,
    term: r.term,
    regex: new RegExp(
      `(?<![\\p{L}\\p{N}])${escapeRegExp(r.caseSensitive ? r.rawTerm : r.term)}(?![\\p{L}\\p{N}])`,
      r.caseSensitive ? "u" : "iu"
    )
  }));
})();
function getCountryByCode(code) {
  const clean = normalizeIsoAlpha2(code);
  if (!clean) return null;
  return BY_CODE.get(clean) || null;
}
function flagEmojiToCode(text) {
  const sub = text.match(SUBDIVISION_FLAG_REGEX);
  const match = text.match(REGIONAL_PAIR_REGEX);
  const subIdx = sub && sub.index !== void 0 ? sub.index : Infinity;
  const regIdx = match && match.index !== void 0 ? match.index : Infinity;
  if (sub && subIdx <= regIdx) {
    const decoded = Array.from(sub[1]).map((ch) => String.fromCharCode(ch.codePointAt(0) - 917504)).join("").toLowerCase();
    if (decoded === "gbeng") return "ENG";
    if (decoded === "gbsct") return "SCT";
    if (decoded === "gbwls") return "WLS";
  }
  if (!match) return null;
  const chars = Array.from(match[0]);
  if (chars.length !== 2) return null;
  const a = chars[0].codePointAt(0) - 127462 + 65;
  const b = chars[1].codePointAt(0) - 127462 + 65;
  const rawCode = String.fromCharCode(a, b);
  return /^[A-Z]{2}$/.test(rawCode) ? normalizeIsoAlpha2(rawCode) : null;
}
function stripFlags(text) {
  return text.replace(/\u{1F3F4}[\u{E0061}-\u{E007A}]{2,6}\u{E007F}/gu, "").replace(/\u{1F3F4}/gu, "").replace(/[\u{1F1E6}-\u{1F1FF}]{2}/gu, "");
}
function findCountryMatch(text) {
  if (!text || !text.trim()) return null;
  const flagCode = flagEmojiToCode(text);
  if (flagCode) {
    const byFlag = getCountryByCode(flagCode);
    if (byFlag) return byFlag;
    return { code: flagCode, uk: flagCode, en: flagCode };
  }
  const cleanedText = text.replace(/[’`ʼ]/g, "'").replace(/[\u00A0\u200B-\u200D]/g, " ");
  let bestEntry = null;
  let bestIndex = Infinity;
  let bestLen = -1;
  for (const rule of COMPILED_ALIAS_RULES) {
    const m = rule.regex.exec(cleanedText);
    if (!m) continue;
    const idx = m.index;
    const len = rule.term.length;
    if (idx < bestIndex || idx === bestIndex && len > bestLen) {
      bestEntry = rule.entry;
      bestIndex = idx;
      bestLen = len;
      if (idx === 0 && len >= 10) break;
    }
  }
  if (bestEntry) return bestEntry;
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
function resolveCountryEntry(input) {
  const cleanCode = normalizeIsoAlpha2(input.code || "");
  const rawUk = (input.nameUk || "").trim();
  const rawEn = (input.nameEn || "").trim();
  const isGenericName = (s) => {
    const low = s.toLowerCase();
    return !s || low === "xx" || low === "\u0443\u0447\u0430\u0441\u043D\u0438\u043A" || low === "entry" || /^[a-z]{2,4}$/i.test(s);
  };
  const byCode = cleanCode && cleanCode !== "XX" ? getCountryByCode(cleanCode) : null;
  const byUk = !isGenericName(rawUk) ? findCountryMatch(rawUk) : null;
  const byEn = !byUk && !isGenericName(rawEn) ? findCountryMatch(rawEn) : null;
  const byName = byUk || byEn;
  if (byName && (!byCode || cleanCode === "XX" || byCode.code === byName.code || byName.code === "ENG" || byName.code === "SCT" || byName.code === "WLS")) {
    return { code: byName.code, uk: byName.uk, en: byName.en };
  }
  if (byCode) {
    return { code: byCode.code, uk: byCode.uk, en: byCode.en };
  }
  return {
    code: cleanCode || "XX",
    uk: rawUk || cleanCode || "\u0423\u0447\u0430\u0441\u043D\u0438\u043A",
    en: rawEn || rawUk || cleanCode || "Entry"
  };
}
var ROMAN_SEASON_MAP = {
  I: "01",
  II: "02",
  III: "03",
  IV: "04",
  V: "05",
  VI: "06",
  VII: "07",
  VIII: "08",
  IX: "09",
  X: "10"
};
function formatDurationSec(seconds) {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return "03:00";
  const s = Math.floor(seconds);
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}
function extractSeasonMeta(text, publishedAt) {
  let season;
  let year;
  const svMatch = text.match(/(?:super\s*star\s*vision|star\s*vision|#?sv|#?star)\s*[:#№|/-]?\s*0?(\d{1,2})(?![\p{L}\p{N}])/iu);
  if (svMatch) {
    season = `SV${svMatch[1].padStart(2, "0")}`;
  } else {
    const romanMatch = text.match(/(?:super\s*star\s*vision|star\s*vision|сезон|season)\s*[:#№|/-]?\s*(VIII|VII|III|IV|VI|IX|II|I|V|X)(?![\p{L}\p{N}])/iu);
    if (romanMatch) {
      const mapped = ROMAN_SEASON_MAP[romanMatch[1].toUpperCase()];
      if (mapped) season = `SV${mapped}`;
    } else {
      const seasonMatch = text.match(/(?:сезон|season|#сезон|#season)\s*[:#№-]?\s*0?(\d{1,2})(?![\p{L}\p{N}])/iu);
      if (seasonMatch) {
        season = `SV${seasonMatch[1].padStart(2, "0")}`;
      } else {
        const ordMatch = text.match(/(?<![\p{L}\p{N}])([1-9])\s*(?:-?й|-?го|st|nd|rd|th)?\s*(?:сезон|season|star\s*vision)(?![\p{L}\p{N}])/iu);
        if (ordMatch) {
          season = `SV${ordMatch[1].padStart(2, "0")}`;
        } else {
          const editionMatch = text.match(/(?:випуск|edition|едішн)\s*[:#№-]?\s*0?(\d{1,2})(?![\p{L}\p{N}])/iu);
          if (editionMatch) {
            season = `SV${editionMatch[1].padStart(2, "0")}`;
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
  const rankMatch = text.match(/(?:місце|place|rank)\s*[:#№-]?\s*(\d{1,2})(?![\p{L}\p{N}])/iu) || text.match(/^#?(\d{1,2})\s*(?:місце|місці|place)(?![\p{L}\p{N}])/imu);
  const rank = rankMatch ? Math.max(1, Math.min(60, Number(rankMatch[1]))) : void 0;
  const pointsMatch = text.match(/(\d{1,4})\s*(?:балів|бали|бал|очок|points|pts)(?![\p{L}\p{N}])/iu);
  const points = pointsMatch ? Math.max(0, Number(pointsMatch[1])) : void 0;
  const juryMatch = text.match(/(?:журі|jury)\s*[:—–-]?\s*(\d{1,4})(?![\p{L}\p{N}])/iu);
  const juryPoints = juryMatch ? Math.max(0, Number(juryMatch[1])) : void 0;
  const teleMatch = text.match(/(?:глядач(?:і|ів)|телеголос(?:ування)?|televote|tele)\s*[:—–-]?\s*(\d{1,4})(?![\p{L}\p{N}])/iu);
  const telePoints = teleMatch ? Math.max(0, Number(teleMatch[1])) : void 0;
  return { season, year, rank, points, juryPoints, telePoints };
}
var IGNORED_META_TAGS = /* @__PURE__ */ new Set([
  "newcountry",
  "new_country",
  "new-country",
  "\u043F\u0456\u0441\u043D\u044F",
  "song",
  "\u0437\u0430\u044F\u0432\u043A\u0430",
  "entry",
  "\u0443\u0447\u0430\u0441\u043D\u0438\u043A",
  "participant",
  "starvision",
  "\u0441\u0435\u0437\u043E\u043D",
  "season",
  "beyondsound",
  "unitedbylight",
  "winter",
  "christmas"
]);
function hasNewCountryTag(text) {
  return /#new[_\-]?country\b/i.test(text || "");
}
function normalizeTagToken(raw) {
  return raw.replace(/^#/, "").replace(/[_\-]+/g, " ").replace(/\s+/g, " ").trim();
}
function isMetaTag(rawTag) {
  const bare = rawTag.replace(/^#/, "").toLowerCase();
  if (!bare) return true;
  if (IGNORED_META_TAGS.has(bare)) return true;
  if (/^(?:sv|star)\d{1,2}$/i.test(bare)) return true;
  if (/^(?:super)?star\s*vision\d{0,2}$/i.test(bare)) return true;
  if (/^(?:сезон|season)\d{1,2}$/i.test(bare)) return true;
  if (/^20[12]\d$/.test(bare)) return true;
  return false;
}
function findCountryFromTag(tagValue) {
  const cleaned = tagValue.trim();
  if (!cleaned) return null;
  if (/^[A-Za-z]{2,4}$/.test(cleaned)) {
    const byCode = getCountryByCode(cleaned);
    if (byCode) return byCode;
  }
  const lower = normalizeForCountrySearch(cleaned);
  const exact = COUNTRY_LOOKUP.find((c) => {
    const candidates = [c.uk, c.en, ...c.aliases || []].map((v) => normalizeForCountrySearch(v));
    return candidates.some(
      (cand) => cand === lower || cand.replace(/['\s-]+/g, "") === lower.replace(/['\s-]+/g, "")
    );
  });
  if (exact) return exact;
  return findCountryMatch(cleaned);
}
function extractHashtagEntry(text) {
  const rawTags = text.match(/#[\p{L}\p{N}_-]+/gu) || [];
  let country = null;
  const details = [];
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
function cleanTrackSegment(s) {
  return s.replace(/(?:\s+|(?<=[\p{L}]))\d{1,2}\/\s*(?:\d{1,2}|\?)\s*$/u, "").replace(/^[«"'„]+|[»"'“]+$/g, "").trim();
}
function isStructuralNoiseField(raw, allowNumeric = false) {
  const s = (raw || "").trim();
  if (!s) return true;
  if (s.length < 1 || s.length > 90) return true;
  if (/https?:\/\/|www\.|t\.me\/|@[a-z0-9_]{3,}/i.test(s)) return true;
  if (allowNumeric) {
    if (/^[^\p{L}\p{N}]+$/u.test(s)) return true;
  } else if (/^[\d\s.,:;!?()[\]{}/\\|_+=*~`'"«»“„—–-]+$/.test(s)) {
    return true;
  }
  if (/^\d{1,2}:\d{2}(?:\s|$)/.test(s)) return true;
  if (/(?:голосуван(?:ня)?\s+(?:відкрит|закрит|триває|завершен)|дедлайн|deadline|вільн[іи]\s+країн|зайнят[іи]\s+країн|список\s+країн|реєстраці[яї]|подати\s+заявк|прийом\s+заяв|офіційний\s+плейлист|жеребкуван|порядок\s+виступ)/i.test(
    s
  )) {
    return true;
  }
  return false;
}
function isNoiseFieldValue(raw) {
  const s = (raw || "").trim();
  if (isStructuralNoiseField(s)) return true;
  if (s.length < 2) return true;
  if (/(?:голосуван|голосуй|проголосуй|опитуван|відкрито|закрито|зайнят[іи]|реєстрац|правил[ао]|плейлист|playlist|spotify|youtube|трансляц|початок\s+ефір|старт\s+шоу|нагаду|дякую|вітаємо|вітаю|всім\s+привіт|^привіт|увага!?$|оголошен|новин[иа]|анонс|тизер|рекап|recap|дискваліфік|підписуй|репост|коментар|обговорен|не\s+забудьте|хто\s+пройде|хто\s+переможе|інтервал|ведуч[іи]|встигн|перелік)/i.test(
    s
  )) {
    return true;
  }
  const wordCount = s.split(/\s+/).filter(Boolean).length;
  if (wordCount > 10 && /[?!]$/.test(s)) return true;
  return false;
}
function isGenericAudioName(raw) {
  const s = (raw || "").trim().toLowerCase();
  if (!s) return true;
  return /^(?:audio|voice|recording|track|file|song|music|video|img|photo|recap|intro|outro|jingle|anthem|interval|voting|soundtrack|mix|demo|teaser|promo|test)[\s_\-#]*\d*$/i.test(
    s
  );
}
function isAnnouncementOrNonSongPost(text) {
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
  if (/(?:опитуван|голосуван(?:ня)?\s+(?:відкрит|закрит|триває|завершен|розпочал)|відкрито\s+голосуван|закрито\s+голосуван|дедлайн|deadline|вільн[іи]\s+країн|зайнят[іи]\s+країн|список\s+країн|прийом\s+заяв|реєстраці[яї]|подати\s+заявк|правила\s+конкурсу|розклад\s+(?:ефір|шоу|сезон)|нагадуємо|всім\s+привіт|добрий\s+(?:день|вечір|ранок)|рекап\s+усіх|плейлист\s+(?:сезон|конкурс)|офіційний\s+плейлист|хто\s+переможе|хто\s+пройде|з\s+новим\s+роком|з\s+різдвом)/i.test(
    text
  )) {
    return true;
  }
  const withoutLinks = text.replace(/https?:\/\/\S+|www\.\S+|t\.me\/\S+|@[\p{L}\p{N}_]+/gu, "").trim();
  if (!withoutLinks || withoutLinks.length < 4) return true;
  if (/^#?\d{1,2}\s+місце(?![\p{L}\p{N}])/imu.test(text) && !/(?:артист|artist|пісня|song)\s*[:—–-]/i.test(text)) {
    return true;
  }
  return false;
}
function isHeaderSloganLine(cleanedLine, country) {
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
function parseSongRecord(input) {
  const text = (input.text || "").trim();
  const audio = input.audio;
  const hasTagGate = hasNewCountryTag(text);
  if (input.requireNewCountryTag && !hasTagGate) {
    return null;
  }
  if (!hasTagGate && isAnnouncementOrNonSongPost(text)) {
    return null;
  }
  const tagEntry = extractHashtagEntry(text);
  const country = tagEntry.country || findCountryMatch(text);
  const meta = extractSeasonMeta(text, input.publishedAt);
  const season = meta.season || input.fallbackSeason;
  const countryLabel = text.match(/(?:країна|country)\s*[:—–-]\s*([^\n]+)/i)?.[1]?.trim();
  const artistLabel = text.match(/(?:артист|виконавець|artist|singer)\s*[:—–-]\s*([^\n]+)/i)?.[1]?.trim();
  const songLabel = text.match(/(?:пісня|трек|композиція|song|track|title)\s*[:—–-]\s*([^\n]+)/i)?.[1]?.trim();
  if (artistLabel && songLabel) {
    const cleanArtist = artistLabel.replace(/https?:\/\/\S+/g, "").replace(/#[\p{L}\p{N}_-]+/gu, "").trim();
    const cleanSong = cleanTrackSegment(songLabel.replace(/https?:\/\/\S+/g, "").replace(/#[\p{L}\p{N}_-]+/gu, "").trim());
    if (!isNoiseFieldValue(cleanArtist) && !isNoiseFieldValue(cleanSong)) {
      const resolvedCountry = countryLabel ? findCountryFromTag(countryLabel) : country;
      const finalCountry = resolveCountryEntry({
        code: resolvedCountry?.code || countryLabel?.match(/^[A-Za-z]{2,4}$/)?.[0],
        nameUk: resolvedCountry?.uk || countryLabel,
        nameEn: resolvedCountry?.en || countryLabel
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
        publishedAt: input.publishedAt
      };
    }
  }
  if (audio && (audio.title || audio.performer || audio.fileName)) {
    let artist = (audio.performer || "").trim();
    let songTitle = (audio.title || "").trim();
    const hasExplicitTags = Boolean(artist && songTitle);
    if ((!artist || !songTitle) && audio.fileName) {
      const base = audio.fileName.replace(/\.[^.]+$/, "").replace(/_/g, " ").trim();
      if (!isGenericAudioName(base)) {
        const parts = base.split(/\s*[—–-]\s*/);
        if (parts.length >= 2) {
          artist = artist || parts[0].trim();
          songTitle = songTitle || parts.slice(1).join(" - ").trim();
        } else if (!songTitle && country) {
          songTitle = base;
        }
      }
    }
    const cleanArtist = artist.trim();
    const cleanSong = cleanTrackSegment(songTitle);
    const validArtist = !isGenericAudioName(cleanArtist) && !isNoiseFieldValue(cleanArtist);
    const validSong = !isGenericAudioName(cleanSong) && !isNoiseFieldValue(cleanSong);
    if (validArtist && validSong && (country || hasExplicitTags || hasTagGate)) {
      const finalCountry = country ? resolveCountryEntry({ code: country.code, nameUk: country.uk, nameEn: country.en }) : { code: "XX", uk: "\u0423\u0447\u0430\u0441\u043D\u0438\u043A", en: "Entry" };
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
        publishedAt: input.publishedAt
      };
    }
  }
  if (hasTagGate && (country || tagEntry.details.length > 0) && tagEntry.details.length >= 1) {
    const resolvedCountry = country ? resolveCountryEntry({ code: country.code, nameUk: country.uk, nameEn: country.en }) : { code: "XX", uk: tagEntry.details[0] || "\u0423\u0447\u0430\u0441\u043D\u0438\u043A", en: tagEntry.details[0] || "Entry" };
    const remaining = country ? tagEntry.details : tagEntry.details.slice(1);
    const artistFromTags = remaining[0] || artistLabel || resolvedCountry.uk;
    const songFromTags = remaining.slice(1).join(" ") || songLabel || "\u041D\u043E\u0432\u0430 \u0437\u0430\u044F\u0432\u043A\u0430";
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
      publishedAt: input.publishedAt
    };
  }
  const hasSongSignal = hasTagGate || Boolean(flagEmojiToCode(text)) || /#(?:пісня|song|заявка|entry)(?![\p{L}\p{N}_-])/iu.test(text);
  if (hasSongSignal && country) {
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    for (const line of lines.slice(0, 8)) {
      const cleaned = stripFlags(line).replace(/#[\p{L}\p{N}_-]+/gu, "").replace(/^\d{1,2}\s*[.):/|]\s*/, "").trim();
      if (!cleaned) continue;
      if (/^(?:активно\s+підтримуємо|результати|голосування|дедлайн|початок|фінал)/i.test(cleaned)) {
        continue;
      }
      if (isHeaderSloganLine(cleaned, country)) continue;
      const parts = cleaned.split(/\s*[—–-]\s*/).map((p) => p.trim()).filter(Boolean);
      const isBadSongLinePart = (val) => isNoiseFieldValue(val) || /(?:балів|бали|бал|очок|points|pts|місце|place|ефір|півфінал|фінал)/i.test(val) || /^\d+$/.test(val);
      if (parts.length >= 3) {
        const artistPart = parts[1];
        const songPart = cleanTrackSegment(parts.slice(2).join(" - "));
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
          publishedAt: input.publishedAt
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
          publishedAt: input.publishedAt
        };
      }
    }
  }
  if (hasTagGate && country) {
    return {
      id: `song_${input.messageId}`,
      messageId: input.messageId,
      countryCode: country.code,
      countryNameUk: country.uk.slice(0, 60),
      countryNameEn: country.en.slice(0, 60),
      artist: (artistLabel || country.uk).slice(0, 80),
      songTitle: cleanTrackSegment(songLabel || "\u041D\u043E\u0432\u0430 \u0437\u0430\u044F\u0432\u043A\u0430").slice(0, 100),
      duration: formatDurationSec(audio?.duration),
      season,
      year: meta.year,
      rank: meta.rank,
      points: meta.points,
      juryPoints: meta.juryPoints,
      telePoints: meta.telePoints,
      audioProxyUrl: audio?.proxyUrl,
      postUrl: input.postUrl,
      publishedAt: input.publishedAt
    };
  }
  return null;
}

// server/telegram.ts
var IS_SERVERLESS = process.env.VERCEL === "1" || Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);
var BUNDLED_DATA_DIR = path.resolve(process.cwd(), "data");
var DATA_DIR = IS_SERVERLESS ? path.resolve("/tmp", "starvision-data") : BUNDLED_DATA_DIR;
var TG_STATE_FILE = path.join(DATA_DIR, "telegram-state.json");
var BUNDLED_TG_STATE_FILE = path.join(BUNDLED_DATA_DIR, "telegram-state.json");
var DESIGN_DIR = path.join(DATA_DIR, "telegram-design");
var FILE_ID_RE = /^[A-Za-z0-9_-]{8,256}$/;
var MAX_POSTS = 500;
var MAX_DETECTED_SONGS = 400;
var SYNC_INTERVAL_MS = 6e4;
var MANUAL_SYNC_COOLDOWN_MS = 12e3;
var MAX_DESIGN_BYTES = 10 * 1024 * 1024;
function createEmptyState() {
  return {
    version: 1,
    lastUpdateId: 0,
    lastSyncedAt: null,
    lastSyncStatus: "idle",
    lastSyncMessage: "",
    channelTitle: "",
    channelUsername: "",
    posts: [],
    detectedSongs: [],
    activeDesign: null,
    designHistory: []
  };
}
function rgbToHex(r, g, b) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  return "#" + [clamp(r), clamp(g), clamp(b)].map((n) => n.toString(16).padStart(2, "0")).join("").toUpperCase();
}
function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0
  ];
}
function luminance(r, g, b) {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}
function saturation(r, g, b) {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === 0) return 0;
  return (max - min) / max;
}
function mixRgb(a, b, weightB) {
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(
    a[0] + (b[0] - a[0]) * w,
    a[1] + (b[1] - a[1]) * w,
    a[2] + (b[2] - a[2]) * w
  );
}
function colorDistance(a, b) {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}
function fallbackPalette() {
  return {
    themeSurfaceMode: "dark",
    themeBg: "#0B1220",
    themeSurface: "#132038",
    themeInk: "#F4F7FB",
    themeAccent: "#38BDF8",
    highlightA: "#38BDF8",
    highlightB: "#818CF8",
    swatches: ["#0B1220", "#132038", "#38BDF8", "#818CF8"]
  };
}
function extractPaletteFromBuffer(buffer, mimeType) {
  let pixels = null;
  let width = 0;
  let height = 0;
  try {
    if (mimeType.includes("png")) {
      const png = import_pngjs.PNG.sync.read(buffer);
      pixels = png.data;
      width = png.width;
      height = png.height;
    } else if (mimeType.includes("jpeg") || mimeType.includes("jpg")) {
      const decoded = import_jpeg_js.default.decode(buffer, { useTArray: true, formatAsRGBA: true });
      pixels = decoded.data;
      width = decoded.width;
      height = decoded.height;
    }
  } catch (err) {
    console.warn("Palette decode fallback:", err instanceof Error ? err.message : "unknown");
    return fallbackPalette();
  }
  if (!pixels || width === 0 || height === 0) {
    return fallbackPalette();
  }
  const totalPixels = width * height;
  const step = Math.max(1, Math.floor(totalPixels / 2500));
  const buckets = /* @__PURE__ */ new Map();
  let avgR = 0;
  let avgG = 0;
  let avgB = 0;
  let sampleCount = 0;
  for (let i = 0; i < totalPixels; i += step) {
    const idx = i * 4;
    const r = pixels[idx];
    const g = pixels[idx + 1];
    const b = pixels[idx + 2];
    const a = pixels[idx + 3];
    if (a < 180) continue;
    avgR += r;
    avgG += g;
    avgB += b;
    sampleCount += 1;
    const br = Math.round(r / 24) * 24;
    const bg = Math.round(g / 24) * 24;
    const bb = Math.round(b / 24) * 24;
    const key = `${br},${bg},${bb}`;
    const entry = buckets.get(key);
    if (entry) {
      entry.r += r;
      entry.g += g;
      entry.b += b;
      entry.count += 1;
    } else {
      buckets.set(key, { r, g, b, count: 1 });
    }
  }
  if (sampleCount === 0 || buckets.size === 0) {
    return fallbackPalette();
  }
  avgR /= sampleCount;
  avgG /= sampleCount;
  avgB /= sampleCount;
  const sorted = Array.from(buckets.values()).map((entry) => {
    const r = entry.r / entry.count;
    const g = entry.g / entry.count;
    const b = entry.b / entry.count;
    const sat = saturation(r, g, b);
    const lum = luminance(r, g, b);
    return {
      rgb: [r, g, b],
      hex: rgbToHex(r, g, b),
      count: entry.count,
      sat,
      lum,
      // Favor saturated, mid-luminance hues for accent selection
      accentScore: entry.count * (0.25 + sat * 2.4) * (lum > 0.16 && lum < 0.85 ? 1 : 0.35)
    };
  }).sort((a, b) => b.count - a.count);
  const primaryDominant = sorted[0]?.rgb || [avgR, avgG, avgB];
  const avgLum = luminance(avgR, avgG, avgB);
  const isDark = avgLum < 0.56;
  const byAccent = [...sorted].sort((a, b) => b.accentScore - a.accentScore);
  const accentEntry = byAccent.find((c) => colorDistance(c.rgb, primaryDominant) > 40) || byAccent[0];
  let accentRgb = accentEntry ? accentEntry.rgb : [56, 189, 248];
  if (isDark && luminance(accentRgb[0], accentRgb[1], accentRgb[2]) < 0.38) {
    const lifted = mixRgb(accentRgb, [255, 255, 255], 0.35);
    accentRgb = hexToRgb(lifted);
  } else if (!isDark && luminance(accentRgb[0], accentRgb[1], accentRgb[2]) > 0.65) {
    const deepened = mixRgb(accentRgb, [15, 23, 42], 0.35);
    accentRgb = hexToRgb(deepened);
  }
  const secondaryEntry = byAccent.find((c) => colorDistance(c.rgb, accentRgb) > 55) || sorted[1] || accentEntry;
  const highlightARgb = accentRgb;
  const highlightBRgb = secondaryEntry ? secondaryEntry.rgb : accentRgb;
  const themeBg = isDark ? mixRgb(primaryDominant, [8, 12, 22], 0.72) : mixRgb(primaryDominant, [246, 248, 252], 0.84);
  const themeSurface = isDark ? mixRgb(primaryDominant, [16, 24, 38], 0.58) : mixRgb(primaryDominant, [255, 255, 255], 0.9);
  const themeInk = isDark ? "#F5F7FB" : "#0F172A";
  const themeAccent = rgbToHex(accentRgb[0], accentRgb[1], accentRgb[2]);
  const highlightA = rgbToHex(highlightARgb[0], highlightARgb[1], highlightARgb[2]);
  const highlightB = rgbToHex(highlightBRgb[0], highlightBRgb[1], highlightBRgb[2]);
  const swatches = Array.from(
    /* @__PURE__ */ new Set([themeBg, themeSurface, themeAccent, highlightB, ...sorted.slice(0, 4).map((s) => s.hex)])
  ).slice(0, 5);
  return {
    themeSurfaceMode: isDark ? "dark" : "light",
    themeBg,
    themeSurface,
    themeInk,
    themeAccent,
    highlightA,
    highlightB,
    swatches
  };
}
function safeCompareSecret(a, b) {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}
function normalizeChannelTarget(raw) {
  const s = String(raw || "").trim();
  const urlMatch = s.match(/^(?:https?:\/\/)?(?:www\.)?t\.me\/(?:s\/)?([A-Za-z0-9_]+)\/?$/i);
  if (urlMatch) return `@${urlMatch[1]}`;
  if (/^-?\d+$/.test(s)) return s;
  if (s.startsWith("@")) return s;
  if (/^[A-Za-z0-9_]{4,}$/.test(s)) return `@${s}`;
  return s;
}
function decodeHtmlEntities(html) {
  return html.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|blockquote)>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#0*39;|&apos;/gi, "'").replace(/&nbsp;/gi, " ").replace(/&#(\d+);/g, (_, dec) => {
    const cp = Number(dec);
    return Number.isFinite(cp) && cp > 0 && cp <= 1114111 ? String.fromCodePoint(cp) : "";
  }).replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
    const cp = parseInt(hex, 16);
    return Number.isFinite(cp) && cp > 0 && cp <= 1114111 ? String.fromCodePoint(cp) : "";
  }).replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
function extractTagInnerBalanced(block, classPrefix) {
  const openRe = new RegExp(`<div[^>]+class="[^"]*${classPrefix}[^"]*"[^>]*>`, "i");
  const m = openRe.exec(block);
  if (!m || m.index === void 0) return "";
  let i = m.index + m[0].length;
  let depth = 1;
  while (i < block.length && depth > 0) {
    const nextOpen = block.indexOf("<div", i);
    const nextClose = block.indexOf("</div>", i);
    if (nextClose === -1) break;
    if (nextOpen !== -1 && nextOpen < nextClose) {
      depth += 1;
      i = nextOpen + 4;
    } else {
      depth -= 1;
      if (depth === 0) {
        return block.slice(m.index + m[0].length, nextClose);
      }
      i = nextClose + 6;
    }
  }
  return "";
}
async function fetchPublicChannelWebPosts(username) {
  const cleanUser = username.replace(/^@/, "").trim();
  if (!cleanUser || !/^[A-Za-z0-9_]{3,64}$/.test(cleanUser)) {
    return { channelTitle: "", channelUsername: "", posts: [] };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1e4);
  try {
    const res = await fetch(`https://t.me/s/${encodeURIComponent(cleanUser)}`, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; StarVisionSync/1.0)",
        Accept: "text/html,application/xhtml+xml"
      },
      signal: controller.signal
    });
    if (!res.ok) {
      return { channelTitle: "", channelUsername: cleanUser, posts: [] };
    }
    const html = await res.text();
    const titleHtml = extractTagInnerBalanced(html, "tgme_channel_info_header_title");
    const channelTitle = titleHtml ? decodeHtmlEntities(titleHtml).slice(0, 120) : "";
    const blocks = html.split(/<div[^>]+class="[^"]*tgme_widget_message_wrap[^"]*"/i).slice(1);
    const posts = [];
    for (const block of blocks) {
      if (/tgme_widget_message_service/i.test(block)) continue;
      const postAttr = block.match(/data-post="([^"/]+)\/(\d+)"/i);
      if (!postAttr) continue;
      const postUser = postAttr[1];
      const messageId = Number(postAttr[2]);
      if (!Number.isFinite(messageId) || messageId <= 0) continue;
      const rawTextHtml = extractTagInnerBalanced(block, "tgme_widget_message_text");
      const text = rawTextHtml ? decodeHtmlEntities(rawTextHtml).slice(0, 4e3) : "";
      const links = [];
      const seenLinks = /* @__PURE__ */ new Set();
      const pushWebLink = (label, rawUrl) => {
        const safe = sanitizeSafeUrl(rawUrl);
        if (!safe || seenLinks.has(safe)) return;
        if (safe.toLowerCase().includes(`t.me/${postUser.toLowerCase()}/${messageId}`)) return;
        seenLinks.add(safe);
        links.push({ label: (label || safe).trim().slice(0, 120), url: safe });
      };
      if (rawTextHtml) {
        const linkRe = /<a[^>]+href="(https?:\/\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
        let lm;
        while ((lm = linkRe.exec(rawTextHtml)) !== null) {
          pushWebLink(decodeHtmlEntities(lm[2]), lm[1]);
        }
      }
      if (text) {
        const plainUrls = text.match(/https?:\/\/[^\s<>"')]+/gi) || [];
        for (const u of plainUrls.slice(0, 6)) {
          pushWebLink(u, u);
        }
      }
      const media = [];
      const seenMediaUrls = /* @__PURE__ */ new Set();
      const photoRe = /tgme_widget_message_photo_wrap[^>]*style="[^"]*background-image:url\(['"]?([^'")]+)['"]?\)/gi;
      let pm;
      let pIdx = 0;
      while ((pm = photoRe.exec(block)) !== null) {
        const safePhoto = sanitizeSafeUrl(pm[1]);
        if (!safePhoto || seenMediaUrls.has(safePhoto)) continue;
        seenMediaUrls.add(safePhoto);
        media.push({
          type: "photo",
          fileId: `web_photo_${messageId}_${pIdx++}`,
          proxyUrl: safePhoto
        });
      }
      const videoRe = /<video[^>]+src="([^"]+)"/gi;
      let vm;
      let vIdx = 0;
      while ((vm = videoRe.exec(block)) !== null) {
        const safeVideo = sanitizeSafeUrl(vm[1]);
        if (!safeVideo || seenMediaUrls.has(safeVideo)) continue;
        seenMediaUrls.add(safeVideo);
        media.push({
          type: "video",
          fileId: `web_video_${messageId}_${vIdx++}`,
          mimeType: "video/mp4",
          proxyUrl: safeVideo
        });
      }
      if (!text && media.length === 0) continue;
      const timeMatch = block.match(/<time[^>]+datetime="([^"]+)"/i);
      const parsedTime = timeMatch ? Date.parse(timeMatch[1]) : NaN;
      const publishedAt = Number.isFinite(parsedTime) ? new Date(parsedTime).toISOString() : (/* @__PURE__ */ new Date()).toISOString();
      const editedAt = /tgme_widget_message_edited/i.test(block) ? (/* @__PURE__ */ new Date()).toISOString() : void 0;
      posts.push({
        id: `tg_web_${postUser}_${messageId}`,
        messageId,
        channelUsername: postUser,
        postUrl: `https://t.me/${postUser}/${messageId}`,
        text,
        links: links.slice(0, 10),
        media: media.slice(0, 12),
        publishedAt,
        editedAt,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    return { channelTitle, channelUsername: cleanUser, posts };
  } catch {
    return { channelTitle: "", channelUsername: cleanUser, posts: [] };
  } finally {
    clearTimeout(timer);
  }
}
function matchesConfiguredChannel(chat, configured, resolvedNumericId) {
  if (!configured && !resolvedNumericId) return false;
  if (resolvedNumericId && String(chat.id) === resolvedNumericId) return true;
  const target = normalizeChannelTarget(configured);
  if (/^-?\d+$/.test(target)) {
    return String(chat.id) === target;
  }
  const cleanUser = target.replace(/^@/, "").toLowerCase();
  return Boolean(chat.username && chat.username.toLowerCase() === cleanUser);
}
function extractEntityLinks(text, entities) {
  const found = [];
  const seen = /* @__PURE__ */ new Set();
  const pushLink = (label, rawUrl) => {
    const safeUrl = sanitizeSafeUrl(rawUrl.startsWith("www.") ? `https://${rawUrl}` : rawUrl);
    if (!safeUrl || seen.has(safeUrl)) return;
    seen.add(safeUrl);
    found.push({ label: (label || safeUrl).trim().slice(0, 120), url: safeUrl });
  };
  if (Array.isArray(entities) && text) {
    for (const ent of entities) {
      if (ent.type === "text_link" && ent.url) {
        const snippet = text.slice(ent.offset, ent.offset + ent.length) || ent.url;
        pushLink(snippet, ent.url);
      } else if (ent.type === "url") {
        const rawUrl = text.slice(ent.offset, ent.offset + ent.length);
        pushLink(rawUrl, rawUrl);
      }
    }
  }
  if (text) {
    const matches = text.match(/https?:\/\/[^\s<>"')]+/gi) || [];
    for (const m of matches.slice(0, 8)) {
      pushLink(m, m);
    }
  }
  return found.slice(0, 10);
}
function extractMediaFromMessage(msg) {
  const items = [];
  if (Array.isArray(msg.photo) && msg.photo.length > 0) {
    const sorted = [...msg.photo].sort(
      (a, b) => (b.width || 0) * (b.height || 0) - (a.width || 0) * (a.height || 0)
    );
    const largest = sorted[0];
    if (largest?.file_id && FILE_ID_RE.test(largest.file_id)) {
      items.push({
        type: "photo",
        fileId: largest.file_id,
        fileUniqueId: largest.file_unique_id,
        width: largest.width,
        height: largest.height,
        proxyUrl: `/api/telegram/media/${encodeURIComponent(largest.file_id)}`
      });
    }
  }
  if (msg.video?.file_id && FILE_ID_RE.test(msg.video.file_id)) {
    const thumbId = msg.video.thumbnail?.file_id || msg.video.thumb?.file_id;
    items.push({
      type: "video",
      fileId: msg.video.file_id,
      fileUniqueId: msg.video.file_unique_id,
      mimeType: msg.video.mime_type || "video/mp4",
      fileName: msg.video.file_name,
      width: msg.video.width,
      height: msg.video.height,
      duration: msg.video.duration,
      thumbFileId: thumbId && FILE_ID_RE.test(thumbId) ? thumbId : void 0,
      proxyUrl: `/api/telegram/media/${encodeURIComponent(msg.video.file_id)}`,
      thumbProxyUrl: thumbId && FILE_ID_RE.test(thumbId) ? `/api/telegram/media/${encodeURIComponent(thumbId)}` : void 0
    });
  }
  if (msg.animation?.file_id && FILE_ID_RE.test(msg.animation.file_id)) {
    const thumbId = msg.animation.thumbnail?.file_id || msg.animation.thumb?.file_id;
    items.push({
      type: "animation",
      fileId: msg.animation.file_id,
      fileUniqueId: msg.animation.file_unique_id,
      mimeType: msg.animation.mime_type || "video/mp4",
      fileName: msg.animation.file_name,
      width: msg.animation.width,
      height: msg.animation.height,
      duration: msg.animation.duration,
      thumbFileId: thumbId && FILE_ID_RE.test(thumbId) ? thumbId : void 0,
      proxyUrl: `/api/telegram/media/${encodeURIComponent(msg.animation.file_id)}`,
      thumbProxyUrl: thumbId && FILE_ID_RE.test(thumbId) ? `/api/telegram/media/${encodeURIComponent(thumbId)}` : void 0
    });
  }
  if (msg.audio?.file_id && FILE_ID_RE.test(msg.audio.file_id)) {
    const thumbId = msg.audio.thumbnail?.file_id || msg.audio.thumb?.file_id;
    items.push({
      type: "audio",
      fileId: msg.audio.file_id,
      fileUniqueId: msg.audio.file_unique_id,
      mimeType: msg.audio.mime_type || "audio/mpeg",
      fileName: msg.audio.file_name,
      title: msg.audio.title,
      performer: msg.audio.performer,
      duration: msg.audio.duration,
      thumbFileId: thumbId && FILE_ID_RE.test(thumbId) ? thumbId : void 0,
      proxyUrl: `/api/telegram/media/${encodeURIComponent(msg.audio.file_id)}`,
      thumbProxyUrl: thumbId && FILE_ID_RE.test(thumbId) ? `/api/telegram/media/${encodeURIComponent(thumbId)}` : void 0
    });
  }
  if (msg.document?.file_id && FILE_ID_RE.test(msg.document.file_id)) {
    const mime = msg.document.mime_type || "";
    const isImage = mime.startsWith("image/");
    const isVideo = mime.startsWith("video/");
    const isAudio = mime.startsWith("audio/");
    const thumbId = msg.document.thumbnail?.file_id || msg.document.thumb?.file_id;
    items.push({
      type: isImage ? "photo" : isVideo ? "video" : isAudio ? "audio" : "document",
      fileId: msg.document.file_id,
      fileUniqueId: msg.document.file_unique_id,
      mimeType: mime,
      fileName: msg.document.file_name,
      thumbFileId: thumbId && FILE_ID_RE.test(thumbId) ? thumbId : void 0,
      proxyUrl: `/api/telegram/media/${encodeURIComponent(msg.document.file_id)}`,
      thumbProxyUrl: thumbId && FILE_ID_RE.test(thumbId) ? `/api/telegram/media/${encodeURIComponent(thumbId)}` : void 0
    });
  }
  return items;
}
function parseSongFromPost(post) {
  const audio = post.media.find((m) => m.type === "audio");
  return parseSongRecord({
    messageId: post.messageId,
    text: post.text || "",
    publishedAt: post.publishedAt,
    postUrl: post.postUrl,
    requireNewCountryTag: true,
    audio: audio ? {
      performer: audio.performer,
      title: audio.title,
      fileName: audio.fileName,
      duration: audio.duration,
      proxyUrl: audio.proxyUrl
    } : void 0
  });
}
var TelegramService = class {
  constructor() {
    this.writeChain = Promise.resolve();
    this.pollTimer = null;
    this.isSyncing = false;
    this.lastManualSyncAt = 0;
    this.retryAfterUntil = 0;
    this.filePathCache = /* @__PURE__ */ new Map();
    this.resolvedChannelId = "";
    this.lastChatLookupAt = 0;
    this.onChangeCallback = null;
    this.state = this.loadState();
  }
  setChangeCallback(cb) {
    this.onChangeCallback = cb;
  }
  getBotToken() {
    return (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  }
  getChannelId() {
    return (process.env.TELEGRAM_CHANNEL_ID || "").trim();
  }
  getAdminTelegramId() {
    return (process.env.TELEGRAM_ADMIN_USER_ID || "").trim();
  }
  getWebhookSecret() {
    return (process.env.TELEGRAM_WEBHOOK_SECRET || "").trim();
  }
  isPollingEnabled() {
    const raw = (process.env.TELEGRAM_POLLING_ENABLED || "true").trim().toLowerCase();
    return raw !== "false" && raw !== "0";
  }
  isConfigured() {
    return Boolean(this.getBotToken() && this.getChannelId());
  }
  verifyWebhookSecret(headerValue) {
    const configured = this.getWebhookSecret();
    if (!configured) return true;
    if (!headerValue) return false;
    return safeCompareSecret(headerValue.trim(), configured);
  }
  loadState() {
    try {
      fs.mkdirSync(DESIGN_DIR, { recursive: true });
      const readPath = fs.existsSync(TG_STATE_FILE) ? TG_STATE_FILE : IS_SERVERLESS && fs.existsSync(BUNDLED_TG_STATE_FILE) ? BUNDLED_TG_STATE_FILE : "";
      if (!readPath) {
        const empty = createEmptyState();
        this.writeAtomicSync(empty);
        return empty;
      }
      const raw = fs.readFileSync(readPath, "utf8");
      const parsed = JSON.parse(raw);
      const loadedPosts = Array.isArray(parsed.posts) ? parsed.posts.slice(0, MAX_POSTS) : [];
      const detectedSongs = [];
      for (const post of loadedPosts) {
        const song = parseSongFromPost(post);
        if (song) {
          detectedSongs.push(song);
          if (detectedSongs.length >= MAX_DETECTED_SONGS) break;
        }
      }
      return {
        version: 1,
        lastUpdateId: typeof parsed.lastUpdateId === "number" ? parsed.lastUpdateId : 0,
        lastSyncedAt: typeof parsed.lastSyncedAt === "string" ? parsed.lastSyncedAt : null,
        lastSyncStatus: parsed.lastSyncStatus || "idle",
        lastSyncMessage: typeof parsed.lastSyncMessage === "string" ? parsed.lastSyncMessage : "",
        channelTitle: typeof parsed.channelTitle === "string" ? parsed.channelTitle : "",
        channelUsername: typeof parsed.channelUsername === "string" ? parsed.channelUsername : "",
        posts: loadedPosts,
        detectedSongs,
        activeDesign: parsed.activeDesign || null,
        designHistory: Array.isArray(parsed.designHistory) ? parsed.designHistory.slice(0, 20) : []
      };
    } catch (err) {
      console.error("Failed to load telegram state, starting fresh:", err);
      const empty = createEmptyState();
      this.writeAtomicSync(empty);
      return empty;
    }
  }
  writeAtomicSync(data) {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = `${TG_STATE_FILE}.tmp.${process.pid}.${Date.now()}`;
      fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
      fs.renameSync(tmp, TG_STATE_FILE);
    } catch {
    }
  }
  async saveState() {
    const snapshot = JSON.stringify(this.state, null, 2);
    this.writeChain = this.writeChain.then(async () => {
      await fs.promises.mkdir(DATA_DIR, { recursive: true });
      const tmp = `${TG_STATE_FILE}.tmp.${process.pid}.${Date.now()}`;
      await fs.promises.writeFile(tmp, snapshot, "utf8");
      await fs.promises.rename(tmp, TG_STATE_FILE);
    }).catch(() => {
    });
    return this.writeChain;
  }
  async ensureFreshForServerless() {
    if (this.isSyncing) return;
    if (this.isConfigured() && !this.isPollingEnabled() && this.state.posts.length > 2) return;
    const lastMs = this.state.lastSyncedAt ? Date.parse(this.state.lastSyncedAt) : 0;
    const isStale = !Number.isFinite(lastMs) || Date.now() - lastMs >= SYNC_INTERVAL_MS;
    const needsBackfill = this.state.posts.length <= 2;
    if (isStale || needsBackfill) {
      try {
        await this.syncNow(false);
      } catch {
      }
    }
  }
  resolvePublicChannelUsername() {
    if (this.state.channelUsername && /^[A-Za-z0-9_]{3,64}$/.test(this.state.channelUsername)) {
      return this.state.channelUsername;
    }
    const target = normalizeChannelTarget(this.getChannelId());
    if (target.startsWith("@")) {
      const clean = target.slice(1).trim();
      if (/^[A-Za-z0-9_]{3,64}$/.test(clean)) return clean;
    }
    return "star_visionsc";
  }
  recomputeDetectedSongs() {
    const songs = [];
    for (const post of this.state.posts) {
      const song = parseSongFromPost(post);
      if (song) {
        songs.push(song);
        if (songs.length >= MAX_DETECTED_SONGS) break;
      }
    }
    this.state.detectedSongs = songs;
  }
  mergePublicChannelPosts(scraped) {
    if (scraped.length === 0) return 0;
    let changedCount = 0;
    const byMsgId = /* @__PURE__ */ new Map();
    for (const p of this.state.posts) {
      byMsgId.set(p.messageId, p);
    }
    for (const sp of scraped) {
      const existing = byMsgId.get(sp.messageId);
      if (!existing) {
        this.state.posts.push(sp);
        byMsgId.set(sp.messageId, sp);
        changedCount += 1;
      } else {
        let updated = false;
        if (sp.text && (!existing.text || existing.id.startsWith("tg_web_") && sp.text !== existing.text)) {
          existing.text = sp.text;
          existing.links = sp.links.length > 0 ? sp.links : existing.links;
          updated = true;
        }
        if (sp.links.length > existing.links.length) {
          existing.links = sp.links;
          updated = true;
        }
        const existingHasBotMedia = existing.media.some((m) => m.fileId && !m.fileId.startsWith("web_"));
        if (!existingHasBotMedia && sp.media.length > 0 && existing.media.length === 0) {
          existing.media = sp.media;
          updated = true;
        }
        if (!existing.postUrl && sp.postUrl) {
          existing.postUrl = sp.postUrl;
          updated = true;
        }
        if (!existing.channelUsername && sp.channelUsername) {
          existing.channelUsername = sp.channelUsername;
          updated = true;
        }
        if (updated) {
          existing.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
          changedCount += 1;
        }
      }
    }
    if (changedCount > 0) {
      this.state.posts.sort((a, b) => {
        const tb = Date.parse(b.publishedAt) || 0;
        const ta = Date.parse(a.publishedAt) || 0;
        if (tb !== ta) return tb - ta;
        return b.messageId - a.messageId;
      });
      if (this.state.posts.length > MAX_POSTS) {
        this.state.posts = this.state.posts.slice(0, MAX_POSTS);
      }
      this.recomputeDetectedSongs();
    }
    return changedCount;
  }
  async callTelegramApi(method, body) {
    const token = this.getBotToken();
    if (!token) {
      throw new Error("TELEGRAM_BOT_TOKEN is not configured.");
    }
    const url = `https://api.telegram.org/bot${token}/${method}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15e3);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body || {}),
        signal: controller.signal
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        if (res.status === 429 || json.error_code === 429) {
          const retrySec = Math.max(5, Math.min(300, Number(json.parameters?.retry_after) || 60));
          this.retryAfterUntil = Date.now() + retrySec * 1e3;
          const err = new Error(`Telegram rate limit reached. Retrying after ${retrySec}s.`);
          err.code = "RATE_LIMITED";
          throw err;
        }
        const safeDesc = String(json.description || `HTTP ${res.status}`).replaceAll(token, "[REDACTED]");
        throw new Error(safeDesc);
      }
      return json.result;
    } finally {
      clearTimeout(timer);
    }
  }
  async sendReply(chatId, text, replyToId) {
    try {
      await this.callTelegramApi("sendMessage", {
        chat_id: chatId,
        text: text.slice(0, 1e3),
        reply_to_message_id: replyToId
      });
    } catch {
    }
  }
  async resolveTelegramFilePath(fileId) {
    if (!FILE_ID_RE.test(fileId)) {
      throw new Error("Invalid Telegram file ID.");
    }
    const cached = this.filePathCache.get(fileId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.filePath;
    }
    const fileInfo = await this.callTelegramApi("getFile", {
      file_id: fileId
    });
    const fp = String(fileInfo?.file_path || "");
    if (!fp || fp.includes("..") || !/^[a-zA-Z0-9_./-]+$/.test(fp)) {
      throw new Error("Invalid file path returned from Telegram.");
    }
    this.filePathCache.set(fileId, {
      filePath: fp,
      expiresAt: Date.now() + 45 * 60 * 1e3
      // Telegram file URLs stay valid ~1 hour
    });
    return fp;
  }
  async downloadTelegramFileBuffer(fileId) {
    const token = this.getBotToken();
    const fp = await this.resolveTelegramFilePath(fileId);
    const url = new URL(`https://api.telegram.org/file/bot${token}/${fp}`);
    if (url.hostname !== "api.telegram.org" || url.protocol !== "https:") {
      throw new Error("Blocked unexpected media host.");
    }
    const res = await fetch(url.toString());
    if (!res.ok) {
      throw new Error(`Failed to fetch Telegram media (${res.status}).`);
    }
    const contentLength = Number(res.headers.get("content-length") || "0");
    if (contentLength > MAX_DESIGN_BYTES * 3) {
      throw new Error("Telegram file exceeds allowed size limit.");
    }
    const arrayBuf = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    const ext = path.extname(fp).toLowerCase();
    const headerMime = (res.headers.get("content-type") || "").split(";")[0].trim();
    const mimeType = headerMime && headerMime !== "application/octet-stream" ? headerMime : ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : ext === ".gif" ? "image/gif" : ext === ".mp4" ? "video/mp4" : ext === ".mp3" ? "audio/mpeg" : ext === ".ogg" || ext === ".oga" ? "audio/ogg" : ext === ".m4a" ? "audio/mp4" : ext === ".wav" ? "audio/wav" : ext === ".flac" ? "audio/flac" : "image/jpeg";
    return { buffer, mimeType, filePath: fp };
  }
  upsertChannelPost(msg, isEdit, options) {
    const configured = this.getChannelId();
    const isDirectAdminImport = Boolean(options?.allowAdminDirect);
    if (!isDirectAdminImport && !matchesConfiguredChannel(msg.chat, configured, this.resolvedChannelId)) {
      return false;
    }
    if (!isDirectAdminImport) {
      if (msg.chat.title) this.state.channelTitle = msg.chat.title;
      if (msg.chat.username) this.state.channelUsername = msg.chat.username;
    }
    const text = String(msg.text || msg.caption || "").trim().slice(0, 4e3);
    const entities = msg.entities || msg.caption_entities;
    const links = extractEntityLinks(text, entities);
    const media = extractMediaFromMessage(msg);
    if (!text && media.length === 0) return false;
    const rawDateSec = Number(msg.date);
    const safePublishedMs = Number.isFinite(rawDateSec) && rawDateSec > 0 ? rawDateSec * 1e3 : Date.now();
    const publishedAt = new Date(safePublishedMs).toISOString();
    const rawEditSec = Number(msg.edit_date);
    const editedAt = Number.isFinite(rawEditSec) && rawEditSec > 0 ? new Date(rawEditSec * 1e3).toISOString() : isEdit ? (/* @__PURE__ */ new Date()).toISOString() : void 0;
    const username = isDirectAdminImport ? this.state.channelUsername : msg.chat.username || this.state.channelUsername;
    const postUrl = !isDirectAdminImport && username ? `https://t.me/${username}/${msg.message_id}` : void 0;
    if (msg.media_group_id) {
      const existingGroup = this.state.posts.find((p) => p.mediaGroupId === msg.media_group_id);
      if (existingGroup) {
        for (const m of media) {
          if (!existingGroup.media.some((em) => em.fileId === m.fileId)) {
            existingGroup.media.push(m);
          }
        }
        if (text && (!existingGroup.text || isEdit)) {
          existingGroup.text = text;
          existingGroup.links = links;
        }
        if (editedAt) existingGroup.editedAt = editedAt;
        existingGroup.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        return true;
      }
    }
    const postId = isDirectAdminImport ? `tg_admin_${msg.message_id}` : `tg_${msg.chat.id}_${msg.message_id}`;
    const existingIdx = this.state.posts.findIndex((p) => p.id === postId);
    const record = {
      id: postId,
      messageId: msg.message_id,
      mediaGroupId: msg.media_group_id,
      channelUsername: username || void 0,
      postUrl,
      text,
      links,
      media,
      publishedAt,
      editedAt,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    if (existingIdx !== -1) {
      this.state.posts[existingIdx] = record;
    } else {
      this.state.posts.unshift(record);
    }
    this.state.posts.sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
    if (this.state.posts.length > MAX_POSTS) {
      this.state.posts = this.state.posts.slice(0, MAX_POSTS);
    }
    const parsedSong = parseSongFromPost(record);
    const targetSongId = `song_${record.messageId}`;
    if (parsedSong) {
      const sIdx = this.state.detectedSongs.findIndex((s) => s.id === parsedSong.id);
      if (sIdx !== -1) {
        this.state.detectedSongs[sIdx] = parsedSong;
      } else {
        this.state.detectedSongs.unshift(parsedSong);
      }
      this.state.detectedSongs = this.state.detectedSongs.slice(0, MAX_DETECTED_SONGS);
    } else {
      this.state.detectedSongs = this.state.detectedSongs.filter((s) => s.id !== targetSongId);
    }
    return true;
  }
  isDesignCommand(text, hasImage = false) {
    const trimmed = text.trim();
    if (/^[\/#]new[\s_-]*design(?:@\w+)?\b/i.test(trimmed)) return true;
    if (hasImage && /^\/new(?:@\w+)?(?:\s|$)/i.test(trimmed)) return true;
    return false;
  }
  async handleAdminDesignCommand(msg) {
    const rawText = String(msg.caption || msg.text || "").trim();
    const hasImage = Boolean(
      Array.isArray(msg.photo) && msg.photo.length > 0 || msg.document?.file_id && (msg.document.mime_type || "").startsWith("image/")
    );
    if (!this.isDesignCommand(rawText, hasImage)) return false;
    const adminId = this.getAdminTelegramId();
    const senderId = msg.from?.id !== void 0 ? String(msg.from.id) : "";
    if (!adminId || !senderId || senderId !== adminId) {
      console.warn(
        `Rejected unauthorized /new Design command from Telegram user ID: ${senderId || "unknown"}`
      );
      if (msg.chat?.id && msg.chat.type === "private") {
        await this.sendReply(
          msg.chat.id,
          `\u26D4 \u0423 \u0432\u0430\u0441 \u043D\u0435\u043C\u0430\u0454 \u043F\u0440\u0430\u0432 \u043D\u0430 \u0437\u043C\u0456\u043D\u0443 \u0434\u0438\u0437\u0430\u0439\u043D\u0443 \u0441\u0430\u0439\u0442\u0443. \u0426\u044F \u043A\u043E\u043C\u0430\u043D\u0434\u0430 \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0430 \u043B\u0438\u0448\u0435 \u0430\u0434\u043C\u0456\u043D\u0456\u0441\u0442\u0440\u0430\u0442\u043E\u0440\u0443.

\u0412\u0430\u0448 Telegram ID: ${senderId || "\u043D\u0435\u0432\u0456\u0434\u043E\u043C\u043E"}
(\u042F\u043A\u0449\u043E \u0446\u0435 \u0432\u0430\u0448 \u0430\u043A\u0430\u0443\u043D\u0442 \u2014 \u0432\u043A\u0430\u0436\u0456\u0442\u044C \u0446\u0435 \u0447\u0438\u0441\u043B\u043E \u0443 \u0437\u043C\u0456\u043D\u043D\u0456\u0439 TELEGRAM_ADMIN_USER_ID \u043D\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0456.)`,
          msg.message_id
        );
      }
      return false;
    }
    let fileId = "";
    if (Array.isArray(msg.photo) && msg.photo.length > 0) {
      const sorted = [...msg.photo].sort(
        (a, b) => (b.width || 0) * (b.height || 0) - (a.width || 0) * (a.height || 0)
      );
      fileId = sorted[0]?.file_id || "";
    } else if (msg.document?.file_id && (msg.document.mime_type || "").startsWith("image/")) {
      fileId = msg.document.file_id;
    }
    if (!fileId || !FILE_ID_RE.test(fileId)) {
      await this.sendReply(
        msg.chat.id,
        "\u041F\u0440\u0438\u043A\u0440\u0456\u043F\u0456\u0442\u044C \u0444\u043E\u0442\u043E (PNG \u0430\u0431\u043E JPG) \u0440\u0430\u0437\u043E\u043C \u0456\u0437 \u043A\u043E\u043C\u0430\u043D\u0434\u043E\u044E /new Design \u0443 \u043F\u0456\u0434\u043F\u0438\u0441\u0456.",
        msg.message_id
      );
      return false;
    }
    try {
      const { buffer, mimeType } = await this.downloadTelegramFileBuffer(fileId);
      if (buffer.length === 0 || buffer.length > MAX_DESIGN_BYTES) {
        await this.sendReply(
          msg.chat.id,
          "\u0417\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u0437\u0430\u043D\u0430\u0434\u0442\u043E \u0432\u0435\u043B\u0438\u043A\u0435 (\u043C\u0430\u043A\u0441\u0438\u043C\u0443\u043C 10 \u041C\u0411).",
          msg.message_id
        );
        return false;
      }
      const ext = mimeType.includes("png") ? ".png" : mimeType.includes("webp") ? ".webp" : ".jpg";
      const version = (this.state.activeDesign?.version || 0) + 1;
      const safeFileName = `design-v${version}${ext}`;
      await fs.promises.mkdir(DESIGN_DIR, { recursive: true });
      const targetPath = path.resolve(DESIGN_DIR, safeFileName);
      if (!targetPath.startsWith(DESIGN_DIR + path.sep)) {
        throw new Error("Invalid target design path.");
      }
      await fs.promises.writeFile(targetPath, buffer);
      const palette = extractPaletteFromBuffer(buffer, mimeType);
      const caption = rawText.replace(/^[\/#]new(?:[\s_-]*design)?(?:@\w+)?\s*/i, "").trim().slice(0, 200);
      const updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      this.state.activeDesign = {
        active: true,
        version,
        imageFileName: safeFileName,
        mimeType,
        imageUrl: `/api/telegram/design/image?v=${version}`,
        palette,
        caption,
        updatedAt,
        updatedByTelegramId: senderId
      };
      this.state.designHistory.unshift({
        version,
        caption,
        palette,
        updatedAt,
        updatedByTelegramId: senderId
      });
      this.state.designHistory = this.state.designHistory.slice(0, 15);
      await this.saveState();
      this.onChangeCallback?.("telegram:design");
      await this.sendReply(
        msg.chat.id,
        `\u2705 \u041D\u043E\u0432\u0438\u0439 \u0434\u0438\u0437\u0430\u0439\u043D v${version} \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E \u0439 \u0437\u0430\u0441\u0442\u043E\u0441\u043E\u0432\u0430\u043D\u043E \u043D\u0430 \u0441\u0430\u0439\u0442\u0456!
\u041F\u0430\u043B\u0456\u0442\u0440\u0430: \u0444\u043E\u043D ${palette.themeBg}, \u0430\u043A\u0446\u0435\u043D\u0442 ${palette.themeAccent}.`,
        msg.message_id
      );
      return true;
    } catch (err) {
      console.error("Failed to process /new Design:", err instanceof Error ? err.message : err);
      await this.sendReply(
        msg.chat.id,
        "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u043E\u0431\u0440\u043E\u0431\u0438\u0442\u0438 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F. \u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u043D\u0430\u0434\u0456\u0441\u043B\u0430\u0442\u0438 JPG \u0430\u0431\u043E PNG \u0449\u0435 \u0440\u0430\u0437.",
        msg.message_id
      );
      return false;
    }
  }
  async processUpdate(update) {
    let changed = false;
    let designChanged = false;
    let rejectedReason;
    let replyChatId;
    if (typeof update.update_id === "number" && update.update_id >= this.state.lastUpdateId) {
      this.state.lastUpdateId = update.update_id + 1;
    }
    if (update.channel_post) {
      const ok = this.upsertChannelPost(update.channel_post, false);
      if (ok) changed = true;
    }
    if (update.edited_channel_post) {
      const ok = this.upsertChannelPost(update.edited_channel_post, true);
      if (ok) changed = true;
    }
    if (update.message) {
      const handled = await this.handleAdminDesignCommand(update.message);
      if (handled) {
        designChanged = true;
      } else {
        const adminId = this.getAdminTelegramId();
        const senderId = update.message.from?.id !== void 0 ? String(update.message.from.id) : "";
        const originChat = update.message.forward_origin?.chat || update.message.forward_from_chat;
        const isPrivate = update.message.chat?.type === "private";
        const trimmedText = typeof update.message.text === "string" ? update.message.text.trim() : "";
        const isStartCmd = /^\/(start|myid|id)\b/i.test(trimmedText);
        if (isPrivate) {
          replyChatId = update.message.chat.id;
          if (isStartCmd) {
            await this.sendReply(
              update.message.chat.id,
              `\u0412\u0430\u0448 Telegram ID: ${senderId || "\u043D\u0435\u0432\u0456\u0434\u043E\u043C\u043E"}

\u2022 \u041F\u0435\u0440\u0435\u0448\u043B\u0456\u0442\u044C \u0430\u0431\u043E \u043D\u0430\u0434\u0456\u0448\u043B\u0456\u0442\u044C \u0441\u044E\u0434\u0438 \u043F\u043E\u0441\u0442\u0438 \u0437 \u043A\u0430\u043D\u0430\u043B\u0443 \u2014 \u0432\u043E\u043D\u0438 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u043D\u043E \u043F\u0435\u0440\u0435\u043D\u0435\u0441\u0443\u0442\u044C\u0441\u044F \u043D\u0430 \u0441\u0430\u0439\u0442.
\u2022 \u041D\u0430\u0434\u0456\u0448\u043B\u0456\u0442\u044C \u0444\u043E\u0442\u043E (PNG/JPG) \u0456\u0437 \u043F\u0456\u0434\u043F\u0438\u0441\u043E\u043C /new \u0430\u0431\u043E /new Design, \u0449\u043E\u0431 \u0437\u043C\u0456\u043D\u0438\u0442\u0438 \u0434\u0438\u0437\u0430\u0439\u043D \u0441\u0430\u0439\u0442\u0443.`,
              update.message.message_id
            );
          }
        }
        const msgHasImage = Boolean(
          Array.isArray(update.message.photo) && update.message.photo.length > 0 || update.message.document?.file_id && (update.message.document.mime_type || "").startsWith("image/")
        );
        if (!isStartCmd && !this.isDesignCommand(String(update.message.caption || update.message.text || ""), msgHasImage)) {
          if (!adminId || senderId !== adminId) {
            rejectedReason = "not_admin";
          } else if (originChat) {
            if (!matchesConfiguredChannel(originChat, this.getChannelId(), this.resolvedChannelId)) {
              rejectedReason = "wrong_channel";
            } else {
              const origMsgId = update.message.forward_origin?.message_id || update.message.forward_from_message_id || update.message.message_id;
              const origDate = update.message.forward_origin?.date || update.message.forward_date || update.message.date;
              const synthetic = {
                ...update.message,
                message_id: origMsgId,
                date: origDate,
                chat: originChat
              };
              if (this.upsertChannelPost(synthetic, false)) {
                changed = true;
              }
            }
          } else if (isPrivate) {
            const rawText = String(update.message.text || update.message.caption || "").trim();
            const hasMedia = Boolean(
              Array.isArray(update.message.photo) && update.message.photo.length > 0 || update.message.video || update.message.animation || update.message.audio || update.message.document
            );
            const looksLikeSlashCmd = rawText.startsWith("/");
            const rawFwdSec = Number(
              update.message.forward_origin?.date || update.message.forward_date || update.message.date
            );
            const safeFwdMs = Number.isFinite(rawFwdSec) && rawFwdSec > 0 ? rawFwdSec * 1e3 : Date.now();
            const hasSong = !looksLikeSlashCmd && Boolean(
              parseSongRecord({
                messageId: update.message.message_id,
                text: rawText,
                publishedAt: new Date(safeFwdMs).toISOString(),
                requireNewCountryTag: true
              })
            );
            if (!looksLikeSlashCmd && (hasMedia || rawText.length >= 15 || hasSong)) {
              const origDate = update.message.forward_origin?.date || update.message.forward_date || update.message.date;
              const synthetic = {
                ...update.message,
                date: origDate
              };
              if (this.upsertChannelPost(synthetic, false, { allowAdminDirect: true })) {
                changed = true;
              }
            } else if (!looksLikeSlashCmd && rawText.length > 0) {
              rejectedReason = "no_origin";
            }
          }
        }
      }
    }
    if (update.edited_message) {
      const handled = await this.handleAdminDesignCommand(update.edited_message);
      if (handled) designChanged = true;
    }
    if (changed || designChanged) {
      await this.saveState();
    }
    return { changed, designChanged, rejectedReason, replyChatId };
  }
  async syncNow(manual = false) {
    if (manual && Date.now() - this.lastManualSyncAt < MANUAL_SYNC_COOLDOWN_MS) {
      return {
        ok: true,
        status: this.state.lastSyncStatus === "idle" ? "ok" : this.state.lastSyncStatus,
        message: "Sync ran moments ago \u2014 showing latest cached channel posts.",
        newPosts: 0
      };
    }
    if (this.isSyncing) {
      return { ok: true, status: "syncing", message: "Sync already in progress.", newPosts: 0 };
    }
    this.isSyncing = true;
    if (manual) this.lastManualSyncAt = Date.now();
    let newChanges = 0;
    try {
      const publicUser = this.resolvePublicChannelUsername();
      const webFeed = await fetchPublicChannelWebPosts(publicUser);
      if (webFeed.channelTitle && !this.state.channelTitle) {
        this.state.channelTitle = webFeed.channelTitle;
      }
      if (webFeed.channelUsername && !this.state.channelUsername) {
        this.state.channelUsername = webFeed.channelUsername;
      }
      const mergedWebCount = this.mergePublicChannelPosts(webFeed.posts);
      newChanges += mergedWebCount;
    } catch {
    }
    if (!this.isConfigured()) {
      try {
        this.state.lastSyncedAt = (/* @__PURE__ */ new Date()).toISOString();
        if (this.state.posts.length > 0) {
          this.state.lastSyncStatus = "ok";
          this.state.lastSyncMessage = `\u0421\u0438\u043D\u0445\u0440\u043E\u043D\u0456\u0437\u043E\u0432\u0430\u043D\u043E \u043F\u0443\u0431\u043B\u0456\u0447\u043D\u0438\u0439 \u043A\u0430\u043D\u0430\u043B @${this.resolvePublicChannelUsername()} (\u043F\u043E\u0441\u0442\u0456\u0432: ${this.state.posts.length}). \u0414\u043B\u044F \u043C\u0438\u0442\u0442\u0454\u0432\u043E\u0433\u043E webhook \u0456 /new Design \u0434\u043E\u0434\u0430\u0439\u0442\u0435 TELEGRAM_BOT_TOKEN \u0442\u0430 TELEGRAM_CHANNEL_ID.`;
          await this.saveState();
          if (newChanges > 0) this.onChangeCallback?.("telegram:feed");
          return { ok: true, status: "ok", message: this.state.lastSyncMessage, newPosts: newChanges };
        }
        this.state.lastSyncStatus = "unconfigured";
        this.state.lastSyncMessage = "Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHANNEL_ID on the server to enable live channel sync.";
        return { ok: false, status: "unconfigured", message: this.state.lastSyncMessage, newPosts: 0 };
      } finally {
        this.isSyncing = false;
      }
    }
    if (Date.now() < this.retryAfterUntil) {
      const waitSec = Math.ceil((this.retryAfterUntil - Date.now()) / 1e3);
      this.state.lastSyncStatus = "rate_limited";
      this.state.lastSyncMessage = `Telegram rate limit active. Next retry in ${waitSec}s.`;
      this.isSyncing = false;
      return { ok: false, status: "rate_limited", message: this.state.lastSyncMessage, newPosts: newChanges };
    }
    try {
      const targetChannel = normalizeChannelTarget(this.getChannelId());
      if (targetChannel && Date.now() - this.lastChatLookupAt > 5 * 6e4) {
        try {
          const [me, chatInfo] = await Promise.all([
            this.callTelegramApi("getMe"),
            this.callTelegramApi("getChat", { chat_id: targetChannel })
          ]);
          if (chatInfo?.id) {
            this.resolvedChannelId = String(chatInfo.id);
            if (chatInfo.title) this.state.channelTitle = chatInfo.title;
            if (chatInfo.username) this.state.channelUsername = chatInfo.username;
          }
          if (chatInfo?.type === "channel" && me?.id) {
            try {
              const member = await this.callTelegramApi("getChatMember", {
                chat_id: chatInfo.id,
                user_id: me.id
              });
              if (member.status !== "administrator" && member.status !== "creator") {
                this.state.lastSyncedAt = (/* @__PURE__ */ new Date()).toISOString();
                this.state.lastSyncStatus = "error";
                this.state.lastSyncMessage = `\u0411\u043E\u0442 @${me.username || "bot"} \u043D\u0435 \u0454 \u0430\u0434\u043C\u0456\u043D\u0456\u0441\u0442\u0440\u0430\u0442\u043E\u0440\u043E\u043C \u043A\u0430\u043D\u0430\u043B\u0443 \xAB${chatInfo.title || targetChannel}\xBB. \u0414\u043E\u0434\u0430\u0439\u0442\u0435 \u0439\u043E\u0433\u043E \u0432 \u0430\u0434\u043C\u0456\u043D\u0456\u0441\u0442\u0440\u0430\u0442\u043E\u0440\u0438 \u043A\u0430\u043D\u0430\u043B\u0443 \u0432 Telegram.`;
                await this.saveState();
                return { ok: false, status: "error", message: this.state.lastSyncMessage, newPosts: 0 };
              }
            } catch (memErr) {
              const desc = memErr instanceof Error ? memErr.message : "";
              if (desc.toLowerCase().includes("member list is inaccessible") || desc.toLowerCase().includes("forbidden")) {
                this.state.lastSyncedAt = (/* @__PURE__ */ new Date()).toISOString();
                this.state.lastSyncStatus = "error";
                this.state.lastSyncMessage = `\u0411\u043E\u0442 @${me.username || "bot"} \u0449\u0435 \u043D\u0435 \u0434\u043E\u0434\u0430\u043D\u0438\u0439 \u0430\u0434\u043C\u0456\u043D\u0456\u0441\u0442\u0440\u0430\u0442\u043E\u0440\u043E\u043C \u0443 \u043A\u0430\u043D\u0430\u043B \xAB${chatInfo.title || targetChannel}\xBB. \u0412\u0456\u0434\u043A\u0440\u0438\u0439\u0442\u0435 \u043A\u0430\u043D\u0430\u043B \u2192 \u041D\u0430\u043B\u0430\u0448\u0442\u0443\u0432\u0430\u043D\u043D\u044F \u2192 \u0410\u0434\u043C\u0456\u043D\u0456\u0441\u0442\u0440\u0430\u0442\u043E\u0440\u0438 \u2192 \u0414\u043E\u0434\u0430\u0442\u0438 @${me.username || "\u0431\u043E\u0442\u0430"}.`;
                await this.saveState();
                return { ok: false, status: "error", message: this.state.lastSyncMessage, newPosts: 0 };
              }
            }
          }
          this.lastChatLookupAt = Date.now();
        } catch (chatErr) {
          const desc = chatErr instanceof Error ? chatErr.message : "Unable to reach channel.";
          this.state.lastSyncedAt = (/* @__PURE__ */ new Date()).toISOString();
          this.state.lastSyncStatus = "error";
          this.state.lastSyncMessage = `\u0411\u043E\u0442 \u043D\u0435 \u0431\u0430\u0447\u0438\u0442\u044C \u043A\u0430\u043D\u0430\u043B (${desc}). \u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0442\u0435 TELEGRAM_CHANNEL_ID \u0456 \u0447\u0438 \u0434\u043E\u0434\u0430\u043D\u043E \u0431\u043E\u0442\u0430 \u0430\u0434\u043C\u0456\u043D\u0456\u0441\u0442\u0440\u0430\u0442\u043E\u0440\u043E\u043C \u043A\u0430\u043D\u0430\u043B\u0443.`;
          await this.saveState();
          return { ok: false, status: "error", message: this.state.lastSyncMessage, newPosts: 0 };
        }
      }
      let anyDesign = false;
      let totalUpdatesSeen = 0;
      let rejectedNotAdmin = 0;
      let rejectedNoOrigin = 0;
      let rejectedWrongChannel = 0;
      let lastPrivateChatId;
      for (let page = 0; page < 5; page += 1) {
        const updates = await this.callTelegramApi("getUpdates", {
          offset: this.state.lastUpdateId || void 0,
          limit: 100,
          timeout: 0,
          allowed_updates: ["channel_post", "edited_channel_post", "message", "edited_message"]
        });
        if (!Array.isArray(updates) || updates.length === 0) break;
        totalUpdatesSeen += updates.length;
        for (const u of updates) {
          const { changed, designChanged, rejectedReason, replyChatId } = await this.processUpdate(u);
          if (changed) newChanges += 1;
          if (designChanged) anyDesign = true;
          if (replyChatId) lastPrivateChatId = replyChatId;
          if (rejectedReason === "not_admin") rejectedNotAdmin += 1;
          else if (rejectedReason === "no_origin") rejectedNoOrigin += 1;
          else if (rejectedReason === "wrong_channel") rejectedWrongChannel += 1;
        }
        if (updates.length < 100) break;
      }
      if (lastPrivateChatId) {
        if (newChanges > 0) {
          await this.sendReply(
            lastPrivateChatId,
            `\u2705 \u041F\u0435\u0440\u0435\u043D\u0435\u0441\u0435\u043D\u043E \u043F\u043E\u0441\u0442\u0456\u0432 \u0456\u0437 \u043A\u0430\u043D\u0430\u043B\u0443 \u043D\u0430 \u0441\u0430\u0439\u0442: ${newChanges}. \u0423\u0441\u044C\u043E\u0433\u043E \u0432 \u0431\u0430\u0437\u0456: ${this.state.posts.length}.`
          );
        } else if (rejectedNotAdmin > 0) {
          await this.sendReply(
            lastPrivateChatId,
            `\u26D4 \u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u043F\u0440\u0438\u0439\u043D\u044F\u0442\u0438 \u043F\u0435\u0440\u0435\u0441\u043B\u0430\u043D\u0456 \u043F\u043E\u0441\u0442\u0438: \u0446\u0435\u0439 Telegram-\u0430\u043A\u0430\u0443\u043D\u0442 \u043D\u0435 \u0437\u0431\u0456\u0433\u0430\u0454\u0442\u044C\u0441\u044F \u0437 TELEGRAM_ADMIN_USER_ID.

\u0412\u0430\u0448 Telegram ID: ${lastPrivateChatId}
(\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u0446\u0435 \u0447\u0438\u0441\u043B\u043E \u0443 \u0437\u043C\u0456\u043D\u043D\u0456\u0439 TELEGRAM_ADMIN_USER_ID \u043D\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0456.)`
          );
        } else if (rejectedNoOrigin > 0 || rejectedWrongChannel > 0) {
          await this.sendReply(
            lastPrivateChatId,
            `\u2139\uFE0F \u041F\u043E\u0441\u0442\u0438 \u043D\u0435 \u0434\u043E\u0434\u0430\u043D\u043E (${rejectedNoOrigin ? "\u0431\u0435\u0437 \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F \u043D\u0430 \u043A\u0430\u043D\u0430\u043B \u2014 \u043F\u0435\u0440\u0435\u0441\u0438\u043B\u0430\u0439\u0442\u0435 \u0431\u0435\u0437 \u043F\u0440\u0438\u0445\u043E\u0432\u0443\u0432\u0430\u043D\u043D\u044F \u0430\u0432\u0442\u043E\u0440\u0430" : `\u043D\u0435 \u0437 \u043A\u0430\u043D\u0430\u043B\u0443 @${this.state.channelUsername || targetChannel.replace(/^@/, "")}`}).`
          );
        }
      }
      this.state.lastSyncedAt = (/* @__PURE__ */ new Date()).toISOString();
      this.state.lastSyncStatus = "ok";
      if (newChanges > 0) {
        this.state.lastSyncMessage = `\u0421\u0438\u043D\u0445\u0440\u043E\u043D\u0456\u0437\u043E\u0432\u0430\u043D\u043E \u043D\u043E\u0432\u0438\u0445/\u043E\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u0445 \u043F\u043E\u0441\u0442\u0456\u0432: ${newChanges}.`;
      } else if (rejectedNotAdmin > 0) {
        this.state.lastSyncMessage = `\u041E\u0442\u0440\u0438\u043C\u0430\u043D\u043E \u043F\u043E\u0432\u0456\u0434\u043E\u043C\u043B\u0435\u043D\u044C \u0443 \u0431\u043E\u0442 (${rejectedNotAdmin}), \u0430\u043B\u0435 \u0457\u0445 \u043D\u0430\u0434\u0456\u0441\u043B\u0430\u043D\u043E \u043D\u0435 \u0437 \u0430\u043A\u0430\u0443\u043D\u0442\u0430 TELEGRAM_ADMIN_USER_ID. \u041F\u0435\u0440\u0435\u0441\u0438\u043B\u0430\u0439\u0442\u0435 \u043F\u043E\u0441\u0442\u0438 \u0437\u0456 \u0441\u0432\u043E\u0433\u043E \u0430\u0434\u043C\u0456\u043D-\u0430\u043A\u0430\u0443\u043D\u0442\u0430 Telegram \u0430\u0431\u043E \u043E\u043D\u043E\u0432\u0456\u0442\u044C TELEGRAM_ADMIN_USER_ID.`;
      } else if (rejectedNoOrigin > 0) {
        this.state.lastSyncMessage = `\u041E\u0442\u0440\u0438\u043C\u0430\u043D\u043E \u043F\u043E\u0432\u0456\u0434\u043E\u043C\u043B\u0435\u043D\u044C \u0443 \u0431\u043E\u0442 (${rejectedNoOrigin}), \u0430\u043B\u0435 \u0431\u0435\u0437 \u0434\u0436\u0435\u0440\u0435\u043B\u0430 \u043A\u0430\u043D\u0430\u043B\u0443. \u041F\u0435\u0440\u0435\u0441\u0438\u043B\u0430\u0439\u0442\u0435 \u043F\u043E\u0441\u0442\u0438 \u0437 @${this.state.channelUsername || targetChannel.replace(/^@/, "")} \u0431\u0435\u0437 \u043F\u0440\u0438\u0445\u043E\u0432\u0443\u0432\u0430\u043D\u043D\u044F \u0430\u0432\u0442\u043E\u0440\u0430.`;
      } else if (rejectedWrongChannel > 0) {
        this.state.lastSyncMessage = `\u041E\u0442\u0440\u0438\u043C\u0430\u043D\u043E \u043F\u043E\u0432\u0456\u0434\u043E\u043C\u043B\u0435\u043D\u044C \u0443 \u0431\u043E\u0442 (${rejectedWrongChannel}), \u0430\u043B\u0435 \u0432\u043E\u043D\u0438 \u043F\u0435\u0440\u0435\u0441\u043B\u0430\u043D\u0456 \u043D\u0435 \u0437 \u043A\u0430\u043D\u0430\u043B\u0443 @${this.state.channelUsername || targetChannel.replace(/^@/, "")}.`;
      } else if (this.state.posts.length === 0) {
        let extra = "";
        try {
          const wh = await this.callTelegramApi("getWebhookInfo");
          if (wh?.url) {
            extra = ` (\u0423\u0432\u0430\u0433\u0430: \u0434\u043B\u044F \u0431\u043E\u0442\u0430 \u0430\u043A\u0442\u0438\u0432\u043D\u0438\u0439 webhook, \u0442\u043E\u043C\u0443 polling \u043D\u0435 \u0431\u0430\u0447\u0438\u0442\u044C \u043D\u043E\u0432\u0456 \u043F\u043E\u0432\u0456\u0434\u043E\u043C\u043B\u0435\u043D\u043D\u044F. \u0412\u0438\u043C\u043A\u043D\u0456\u0442\u044C webhook \u0430\u0431\u043E \u043D\u0430\u0434\u0441\u0438\u043B\u0430\u0439\u0442\u0435 \u043E\u043D\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u043D\u0430 /api/telegram/webhook.)`;
          } else if (totalUpdatesSeen === 0) {
            extra = ` (\u041E\u0441\u0442\u0430\u043D\u043D\u0456\u0439 update_id: ${this.state.lastUpdateId}. \u0423 \u0447\u0435\u0440\u0437\u0456 Telegram \u0437\u0430\u0440\u0430\u0437 0 \u043D\u0435\u043F\u0440\u043E\u0447\u0438\u0442\u0430\u043D\u0438\u0445 \u043F\u043E\u0432\u0456\u0434\u043E\u043C\u043B\u0435\u043D\u044C.)`;
          }
        } catch {
        }
        this.state.lastSyncMessage = `\u0411\u043E\u0442 \u043F\u0456\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u043E, \u0430\u043B\u0435 \u043D\u043E\u0432\u0438\u0445 \u043F\u043E\u0441\u0442\u0456\u0432 \u0430\u0431\u043E \u043F\u0435\u0440\u0435\u0441\u043B\u0430\u043D\u0438\u0445 \u043F\u043E\u0432\u0456\u0434\u043E\u043C\u043B\u0435\u043D\u044C \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E${extra}`;
      } else {
        this.state.lastSyncMessage = "\u0421\u0442\u0440\u0456\u0447\u043A\u0430 \u043A\u0430\u043D\u0430\u043B\u0443 \u0430\u043A\u0442\u0443\u0430\u043B\u044C\u043D\u0430.";
      }
      await this.saveState();
      if (newChanges > 0) this.onChangeCallback?.("telegram:feed");
      if (anyDesign) this.onChangeCallback?.("telegram:design");
      return { ok: true, status: "ok", message: this.state.lastSyncMessage, newPosts: newChanges };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Telegram sync failed.";
      const isRateLimited = err?.code === "RATE_LIMITED";
      this.state.lastSyncStatus = isRateLimited ? "rate_limited" : "error";
      this.state.lastSyncMessage = message.slice(0, 240);
      await this.saveState();
      return { ok: false, status: this.state.lastSyncStatus, message: this.state.lastSyncMessage, newPosts: 0 };
    } finally {
      this.isSyncing = false;
    }
  }
  startPolling() {
    if (this.pollTimer) return;
    if (!this.isConfigured() || !this.isPollingEnabled()) {
      return;
    }
    setTimeout(() => {
      this.syncNow(false).catch(() => void 0);
    }, 3e3);
    this.pollTimer = setInterval(() => {
      this.syncNow(false).catch(() => void 0);
    }, SYNC_INTERVAL_MS);
  }
  getActiveDesignImagePath() {
    const design = this.state.activeDesign;
    if (!design || !design.active || !design.imageFileName) return null;
    const base = path.basename(design.imageFileName);
    const resolved = path.resolve(DESIGN_DIR, base);
    if (!resolved.startsWith(DESIGN_DIR + path.sep)) return null;
    if (!fs.existsSync(resolved)) return null;
    return { filePath: resolved, mimeType: design.mimeType || "image/jpeg" };
  }
  async clearActiveDesign() {
    this.state.activeDesign = null;
    await this.saveState();
    this.onChangeCallback?.("telegram:design");
  }
  getPublicStatus() {
    const configured = this.isConfigured();
    const hasPosts = this.state.posts.length > 0;
    return {
      configured,
      hasAdminTelegramId: Boolean(this.getAdminTelegramId()),
      hasWebhookSecret: Boolean(this.getWebhookSecret()),
      pollingEnabled: this.isPollingEnabled(),
      syncIntervalSeconds: SYNC_INTERVAL_MS / 1e3,
      lastSyncedAt: this.state.lastSyncedAt,
      lastSyncStatus: configured || hasPosts ? this.state.lastSyncStatus : "unconfigured",
      lastSyncMessage: configured || hasPosts ? this.state.lastSyncMessage : "Telegram Bot API is not configured yet.",
      channelTitle: this.state.channelTitle,
      channelUsername: this.state.channelUsername || this.resolvePublicChannelUsername(),
      postCount: this.state.posts.length,
      hasCustomDesign: Boolean(this.state.activeDesign?.active)
    };
  }
  getDetectedSongs() {
    return this.state.detectedSongs;
  }
  getPublicFeed() {
    return {
      status: this.getPublicStatus(),
      posts: this.state.posts,
      detectedSongs: this.state.detectedSongs,
      activeDesign: this.state.activeDesign,
      designHistory: this.state.designHistory
    };
  }
  getActiveDesign() {
    return {
      activeDesign: this.state.activeDesign,
      lastSyncedAt: this.state.lastSyncedAt
    };
  }
};
var telegramService = new TelegramService();

// server/vercelTelegram.ts
var TELEGRAM_FILE_ID_RE = /^[A-Za-z0-9_-]{8,256}$/;
function sendJson(res, statusCode, body, cache = "no-store") {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", cache);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(JSON.stringify(body));
}
async function readJsonBody(req) {
  const existing = req.body;
  if (existing !== void 0) {
    if (typeof existing === "string") {
      return existing.trim() ? JSON.parse(existing) : {};
    }
    return existing;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > 1048576) {
      throw new Error("Request payload too large");
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  return raw ? JSON.parse(raw) : {};
}
function getHeader(req, name) {
  const val = req.headers[name.toLowerCase()];
  if (Array.isArray(val)) return val[0];
  return val;
}
async function handler(req, res) {
  const method = (req.method || "GET").toUpperCase();
  const parsedUrl = new URL(req.url || "/api/telegram/feed", "http://localhost");
  const routeParam = parsedUrl.searchParams.get("route") || "";
  const fileIdParam = parsedUrl.searchParams.get("fileId") || "";
  const pathParts = parsedUrl.pathname.replace(/^\/api\/telegram\/?/, "").split("/").filter(Boolean);
  const route = routeParam || pathParts.join("-") || "feed";
  try {
    if (method === "GET" && route === "status") {
      await telegramService.ensureFreshForServerless();
      sendJson(res, 200, telegramService.getPublicStatus());
      return;
    }
    if (method === "GET" && route === "feed") {
      await telegramService.ensureFreshForServerless();
      sendJson(res, 200, telegramService.getPublicFeed());
      return;
    }
    if (method === "GET" && route === "songs") {
      await telegramService.ensureFreshForServerless();
      sendJson(res, 200, { songs: telegramService.getDetectedSongs() });
      return;
    }
    if (method === "GET" && route === "design") {
      sendJson(res, 200, telegramService.getActiveDesign());
      return;
    }
    if (method === "GET" && route === "design-image") {
      const img = telegramService.getActiveDesignImagePath();
      if (!img) {
        sendJson(res, 404, { error: "No active Telegram design image.", code: "NOT_FOUND" });
        return;
      }
      const buffer = await fs2.promises.readFile(img.filePath);
      res.statusCode = 200;
      res.setHeader("Content-Type", img.mimeType);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "public, max-age=60");
      res.end(buffer);
      return;
    }
    if (method === "GET" && (route === "media" || pathParts[0] === "media")) {
      const fileId = (fileIdParam || pathParts[1] || "").trim();
      if (!TELEGRAM_FILE_ID_RE.test(fileId)) {
        sendJson(res, 400, { error: "Invalid Telegram media identifier.", code: "INVALID_FILE_ID" });
        return;
      }
      try {
        const { buffer, mimeType, filePath } = await telegramService.downloadTelegramFileBuffer(fileId);
        const isSafeInline = mimeType.startsWith("image/") && !mimeType.includes("svg") || mimeType.startsWith("video/") || mimeType.startsWith("audio/");
        res.statusCode = 200;
        res.setHeader("Content-Type", isSafeInline ? mimeType : "application/octet-stream");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Cache-Control", "public, max-age=1800, s-maxage=1800");
        if (!isSafeInline) {
          const safeName = path2.basename(filePath).replace(/[^a-zA-Z0-9._-]/g, "_") || "attachment";
          res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
        }
        res.end(buffer);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Unable to fetch Telegram media.";
        const safeMsg = msg.replace(/bot[0-9]+:[A-Za-z0-9_-]+/g, "bot[REDACTED]");
        sendJson(res, 502, { error: safeMsg, code: "TELEGRAM_MEDIA_ERROR" });
      }
      return;
    }
    if (method === "POST" && route === "sync") {
      const result = await telegramService.syncNow(true);
      sendJson(res, 200, {
        ...result,
        feed: telegramService.getPublicFeed()
      });
      return;
    }
    if (method === "POST" && route === "webhook") {
      const secretHeader = getHeader(req, "x-telegram-bot-api-secret-token");
      if (!telegramService.verifyWebhookSecret(secretHeader)) {
        sendJson(res, 401, { error: "Invalid webhook secret token.", code: "UNAUTHORIZED" });
        return;
      }
      const body = await readJsonBody(req);
      if (!body || typeof body !== "object" || typeof body.update_id !== "number") {
        sendJson(res, 400, { error: "Invalid update payload.", code: "VALIDATION_ERROR" });
        return;
      }
      await telegramService.processUpdate(body);
      sendJson(res, 200, { ok: true });
      return;
    }
    sendJson(res, 404, { error: "Telegram API route not found.", code: "NOT_FOUND" });
  } catch (err) {
    console.error("Vercel Telegram API error:", err instanceof Error ? err.message : "unknown");
    sendJson(res, 500, {
      ok: false,
      error: "Telegram API request failed.",
      code: "SERVER_ERROR"
    });
  }
}
export {
  handler as default
};
