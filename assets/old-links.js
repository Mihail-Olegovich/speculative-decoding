// Preserve links shared before the book was split into chapters.
const legacy={eagle:'eagle/#draft',generation:'eagle/#feature',verification:'eagle/#verify',training:'eagle/#training',tree:'eagle/#tree',practice:'practice/'};
if(Object.hasOwn(legacy,location.hash.slice(1)))location.replace(legacy[location.hash.slice(1)]);
