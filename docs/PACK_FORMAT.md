# Level pack format v1
File: JSON resource ff_pack_0000 ... ff_pack_0089 (100 levels each, levels 1001-10000). Test file: ff_pack_selftest (levels 1-10).
{ "format":1, "first":1001, "count":100, "crc32":"8 hex", "levels":[ record, ... ] }
crc32 = CRC-32 (zlib polynomial) of JSON.stringify(levels). Text must be ASCII.
record = { n, c(cols), r(rows), w(world), m(best taps), t(tap limit|null), h(hint), a?(attempts), k(cells), p(packages), j(junction order) }
cells k: [col,row,"c",dir,owner|null,flags(1=coin,2=decoy)] conveyor | [col,row,"j",dir,sol,incoming|null,owner|null] junction
         [col,row,"d",colour,decoyFlag] destination | [col,row,"o",kind] obstacle        (empty cells are not listed)
p: [col,row,colour]   j: [col,row] in the generator's order
Loader (inside the game): ff.ensurePack(n,cb) -> ff.getLevel(n). A pack is refused unless: format/count/first/numbering are right,
CRC-32 matches, every level decodes, has a sane shape, starts unsolved, and its intended solution wins.
Resources are declared with disablePreload=true so a missing file can never stop the game from starting.
