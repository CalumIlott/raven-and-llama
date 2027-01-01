// Curated source words and starter vocabulary; other valid words may be possible.
const WORD_BUILDER_PUZZLES = [
  {"source":"rainbow","level":"easy","words":["air","ban","bar","barn","bin","born","bow","brain","brown","iron","now","own","rain","ran","robin","row","war","win"]},
  {"source":"planet","level":"easy","words":["ant","ape","ate","eat","late","lean","leap","let","nap","neat","net","pale","pan","pat","pen","pet","petal","plane","plant","plate","tale","tap","tape","tea","ten"]},
  {"source":"castle","level":"easy","words":["act","ate","case","cat","east","eat","lace","last","late","least","let","salt","sat","sea","seal","seat","set","tale","tea"]},
  {"source":"pirate","level":"easy","words":["air","ape","are","art","ate","ear","eat","pair","part","pat","pet","pie","pit","rat","rate","rip","tap","tape","tar","tea","tear","tie","tip","tire","trip"]},
  {"source":"stream","level":"easy","words":["are","arm","art","ate","ear","east","eat","mat","mate","meat","met","rat","rate","rest","same","sat","sea","seat","set","star","tar","tea","team","tear"]},
  {"source":"feather","level":"easy","words":["are","art","ate","ear","earth","eat","far","fat","fear","feet","free","hare","hat","heat","her","rat","rate","tar","tea","tear","the","there","three","tree"]},
  {"source":"lantern","level":"easy","words":["ant","are","art","ate","ear","earn","eat","late","lean","learn","let","near","neat","net","ran","rat","rate","tale","tar","tea","tear","ten"]},
  {"source":"panther","level":"easy","words":["ant","ape","are","art","ate","ear","earn","earth","eat","hare","hat","heap","heat","hen","her","nap","near","neat","net","pan","part","pat","path","pen","pet","ran","rat","rate","tap","tape","tar","tea","tear","ten","than","the","then"]},
  {"source":"dolphin","level":"easy","words":["dino","dip","hip","hop","lion","lip","nod","oil","old","pin","pond"]},
  {"source":"badger","level":"easy","words":["age","are","bad","bag","bar","bear","bed","bread","dear","ear","read","red"]},
  {"source":"leopard","level":"easy","words":["ape","are","dear","ear","leap","led","old","pale","read","red","road","rope"]},
  {"source":"cheetah","level":"easy","words":["act","ate","cat","chat","each","eat","hat","heat","tea","teach","the"]},
  {"source":"octopus","level":"easy","words":["cost","cot","cup","cut","out","pot","soup","spot","stop","top"]},
  {"source":"crystal","level":"easy","words":["act","art","car","cart","cat","clay","last","lay","rat","salt","sat","say","star","stay","tar","try"]},
  {"source":"stomach","level":"easy","words":["act","ash","cat","chat","coast","coat","cost","cot","hat","hot","mat","math","most","moth","sat"]},
  {"source":"toucan","level":"easy","words":["act","ant","aunt","can","cat","coat","cot","count","cut","not","nut","out"]},
  {"source":"tornado","level":"easy","words":["and","ant","art","door","dot","nod","not","ran","rat","road","root","tar","toad","torn"]},
  {"source":"thunder","level":"easy","words":["end","hen","her","hunt","net","nut","red","run","ten","the","then","true","tune","turn","under"]},
  {"source":"sparkle","level":"easy","words":["ape","are","ask","ear","lake","leap","pale","park","sea","seal"]},
  {"source":"steady","level":"easy","words":["ate","date","day","east","eat","sad","sat","say","sea","seat","set","stay","tea","yes","yet"]},
  {"source":"shelter","level":"easy","words":["else","heel","her","let","rest","set","the","there","these","three","tree"]},
  {"source":"soldier","level":"easy","words":["led","oil","old","red","ride","rods","rose","side","slide","soil","sold"]},
  {"source":"ancient","level":"easy","words":["act","ant","ate","can","cat","eat","ice","neat","net","nice","nine","tea","ten","tie"]},
  {"source":"attend","level":"easy","words":["and","ant","ate","date","eat","end","neat","net","tea","ten","tent"]},
  {"source":"bargain","level":"easy","words":["air","bag","ban","bar","barn","big","bin","brain","bring","grin","rain","ran","ring"]},
  {"source":"amulet","level":"easy","words":["ate","eat","late","let","mat","mate","meat","melt","met","tale","tea","team"]},
  {"source":"abrupt","level":"easy","words":["art","bar","bat","but","part","pat","rat","rub","tap","tar","tub"]},
  {"source":"glacier","level":"easy","words":["age","air","are","car","care","clear","ear","girl","ice","lace","leg","rice"]},
  {"source":"pyramid","level":"easy","words":["air","arm","day","dip","dry","map","may","pair","pay","rip","yard"]},
  {"source":"fortune","level":"easy","words":["for","four","fun","fur","net","not","note","nut","often","one","our","out","run","ten","tone","tore","torn","true","tune","turn"]},
  {"source":"fragile","level":"easy","words":["age","air","are","ear","elf","fail","fair","far","fear","fire","flag","flea","girl","leaf","leg","life"]},
  {"source":"frantic","level":"easy","words":["act","air","ant","art","can","car","cart","cat","fact","fair","fan","far","fat","fit","rain","ran","rat","tar","train"]},
  {"source":"inspect","level":"easy","words":["ice","nest","net","nice","pen","pet","pie","pin","pine","pit","sent","set","sip","sit","step","ten","tie","tip"]},
  {"source":"fertile","level":"easy","words":["elf","feel","feet","felt","fire","fit","free","left","let","life","lift","tie","tire","tree"]},
  {"source":"durable","level":"easy","words":["able","are","bad","bar","bear","bed","blue","bread","dear","ear","led","read","red","rub"]},
  {"source":"butterfly","level":"medium","words":["belt","bet","blue","but","butter","buy","bye","elf","felt","flute","flutter","fly","fry","fuel","fur","left","let","rub","true","try","tub","turtle","yet"]},
  {"source":"elephant","level":"medium","words":["ant","ape","ate","eat","hat","heal","heap","heat","heel","help","hen","late","lean","leap","let","nap","neat","net","pale","pan","pat","path","pen","pet","petal","plane","plant","plate","tale","tap","tape","tea","ten","than","the","then"]},
  {"source":"sunflower","level":"medium","words":["elf","few","flew","flour","flow","flower","for","four","fuel","fun","fur","low","new","nose","now","one","our","owl","own","rose","row","run","sew","slow","snow","sour","sun","use","wolf"]},
  {"source":"chocolate","level":"medium","words":["act","ate","cat","catch","chat","coal","coat","cool","cot","each","eat","echo","hat","heal","heat","hole","hot","hotel","lace","late","let","tale","tea","teach","the","tool"]},
  {"source":"dinosaur","level":"medium","words":["adios","air","and","dino","iron","nod","our","radios","rain","ran","road","rods","round","run","sad","said","sand","soda","sound","sour","sun"]},
  {"source":"adventure","level":"medium","words":["and","ant","are","art","ate","aunt","date","dear","deer","ear","earn","eat","end","even","ever","near","neat","net","nut","ran","rat","rate","read","red","run","tar","tea","tear","ten","tree","true","tune","turn","under"]},
  {"source":"beautiful","level":"medium","words":["able","ate","bat","beat","belt","bet","bite","blue","but","eat","elf","fail","fat","felt","fit","flat","flea","flute","fuel","late","leaf","left","let","life","lift","table","tail","tale","tea","tie","tub"]},
  {"source":"category","level":"medium","words":["act","age","ago","are","art","ate","car","care","cart","cat","coat","cot","ear","eat","gate","get","goat","great","rat","rate","tar","tea","tear","tore","toy","try","year","yet"]},
  {"source":"treasure","level":"medium","words":["are","art","ate","ear","east","eat","rat","rate","rest","sat","sea","seat","set","star","tar","tea","tear","tree","true","use"]},
  {"source":"sunlight","level":"medium","words":["hit","hug","hunt","light","list","night","nut","shut","sign","sing","sit","sun","thin","thing","this","thus","until"]},
  {"source":"starlight","level":"medium","words":["air","art","ash","girl","hair","hat","hit","last","light","list","rat","right","sail","salt","sat","sit","star","start","tail","tar","that","this"]},
  {"source":"moonlight","level":"medium","words":["hit","hot","into","light","lion","log","long","mint","moon","moth","night","not","oil","thin","thing","tool"]},
  {"source":"waterfall","level":"medium","words":["all","are","art","ate","awe","ear","eat","elf","fall","far","fat","fear","fell","felt","few","flat","flea","flew","late","leaf","left","let","rat","rate","tale","tall","tar","tea","tear","tell","wall","war","water","wear","well","wet"]},
  {"source":"vegetable","level":"medium","words":["able","age","ate","bag","bat","beat","bee","belt","bet","eat","gate","gave","get","late","leg","let","table","tale","tea"]},
  {"source":"telescope","level":"medium","words":["close","cost","cot","else","let","lost","pet","pot","set","sleep","spot","step","stop","top"]},
  {"source":"neighbour","level":"medium","words":["big","bin","bone","born","bring","burn","grin","hen","her","hero","hug","iron","one","our","ring","robin","rub","rug","run"]},
  {"source":"brilliant","level":"medium","words":["air","all","ant","art","ball","ban","bar","barn","bat","bill","bin","brain","nail","rain","ran","rat","tail","tall","tar","train"]},
  {"source":"triangle","level":"medium","words":["age","air","ant","are","art","ate","ear","earn","eat","gate","get","girl","great","grin","late","lean","learn","leg","let","line","nail","near","neat","net","rain","ran","rat","rate","ring","tail","tale","tar","tea","tear","ten","tie","tiger","tire","train"]},
  {"source":"birthday","level":"medium","words":["air","art","bad","bar","bat","bath","bay","bird","day","dry","hair","hard","hat","hay","hit","rat","tar","third","try","yard"]},
  {"source":"painting","level":"medium","words":["ant","nap","paint","pan","pat","pig","pin","pit","tap","tip"]},
  {"source":"question","level":"medium","words":["into","nest","net","noise","nose","not","note","nut","one","out","sent","set","sit","stone","sun","ten","tie","tone","tune","use"]},
  {"source":"learning","level":"medium","words":["age","air","are","ear","earn","girl","grin","lean","learn","leg","line","nail","near","nine","rain","ran","ring"]},
  {"source":"friendly","level":"medium","words":["dry","elf","end","field","find","fine","fire","fly","fry","led","lend","life","line","red","ride"]},
  {"source":"airplane","level":"medium","words":["air","ape","are","ear","earn","lean","leap","learn","line","lip","nail","nap","near","pair","pale","pan","pen","pie","pile","pin","pine","plane","rain","ran","rip"]},
  {"source":"hospital","level":"medium","words":["ash","hat","hip","hit","hop","hot","last","lip","list","lost","oil","past","pat","path","pit","pot","sail","salt","sat","ship","shop","sip","sit","soap","soil","spot","stop","tail","tap","this","tip","top"]},
  {"source":"computer","level":"medium","words":["come","cot","crop","cup","cut","met","more","our","out","pet","pot","rope","top","tore","true"]},
  {"source":"notebook","level":"medium","words":["bet","bone","book","boot","net","not","note","one","ten","tone"]},
  {"source":"festival","level":"medium","words":["ate","east","eat","elf","fail","fast","fat","felt","fit","five","flat","flea","last","late","leaf","least","left","let","life","lift","list","live","safe","sail","salt","sat","sea","seal","seat","set","sit","tail","tale","tea","tie"]},
  {"source":"adaptable","level":"medium","words":["able","ape","ate","bad","bat","beat","bed","belt","bet","date","eat","late","leap","led","let","pale","pat","pet","petal","plate","table","tale","tap","tape","tea"]},
  {"source":"apparent","level":"medium","words":["ant","ape","are","art","ate","ear","earn","eat","nap","near","neat","net","pan","paper","part","pat","pen","pet","ran","rat","rate","tap","tape","tar","tea","tear","ten"]},
  {"source":"assemble","level":"medium","words":["able","base","beam","bee","else","less","same","sea","seal","seem"]},
  {"source":"astonish","level":"medium","words":["ant","ash","hat","hit","hot","into","not","sat","sit","than","thin","this"]},
  {"source":"captivate","level":"medium","words":["act","ape","ate","cap","cat","cave","eat","ice","pat","pet","pie","pit","tap","tape","tea","tie","tip"]},
  {"source":"contract","level":"medium","words":["act","ant","art","can","car","cart","cat","coat","corn","cot","not","ran","rat","tar","torn"]},
  {"source":"curiosity","level":"medium","words":["city","cost","cot","cut","our","out","sit","sort","sour","story","toy","try"]},
  {"source":"playground","level":"hard","words":["ago","and","any","day","dog","dry","glad","gold","land","lay","log","long","nap","nod","old","only","our","pan","pay","play","pond","pound","ran","road","round","rug","run","upon","yard","yarn","young"]},
  {"source":"butterflies","level":"hard","words":["bee","belt","best","bet","bite","blue","bus","but","butter","elf","else","feel","feet","felt","fire","fit","flute","flutter","free","fruit","fuel","fur","left","let","life","lift","list","rest","rub","set","sit","street","test","tie","tire","tree","true","tub","turtle","use"]},
  {"source":"watermelon","level":"hard","words":["ant","are","arm","art","ate","awe","ear","earn","eat","late","lean","learn","let","low","man","mat","mate","mean","meat","melt","men","met","more","name","near","neat","net","new","not","note","now","one","owl","own","ran","rat","rate","row","tale","tar","tea","team","tear","ten","tone","tore","torn","town","tree","want","war","warm","water","wear","went","were","wet","worm"]},
  {"source":"grandparent","level":"hard","words":["age","and","ant","ape","are","art","ate","date","dear","ear","earn","eat","end","garden","gate","get","great","nap","near","neat","net","page","pan","part","pat","pen","pet","ran","rat","rate","read","red","tap","tape","tar","tea","tear","ten"]},
  {"source":"hippopotamus","level":"hard","words":["ash","hat","hip","hit","hop","hot","map","mat","math","most","moth","must","out","past","pat","path","pit","pop","pot","sat","ship","shop","shout","shut","sip","sit","soap","soup","south","spot","stop","tap","this","thus","tip","top"]},
  {"source":"strawberry","level":"hard","words":["are","art","ate","awe","bar","base","bat","bay","bear","beat","best","bet","bye","ear","east","eat","rat","rate","rest","sat","saw","say","sea","seat","set","sew","star","stay","tar","tea","tear","try","war","was","water","way","wear","web","west","wet","year","yes","yet"]},
  {"source":"blackboard","level":"hard","words":["back","bad","bar","bark","black","block","broad","cab","car","card","coal","cold","crab","dark","oak","old","road","rock"]},
  {"source":"basketball","level":"hard","words":["able","all","ask","ate","bake","ball","base","bat","beak","beat","bell","belt","best","bet","east","eat","lake","last","late","least","let","salt","sat","sea","seal","seat","sell","set","skate","table","take","tale","talk","tall","task","tea","tell"]},
  {"source":"rainforest","level":"hard","words":["air","ant","are","art","ate","ear","earn","east","eat","fair","fan","far","fast","fat","fear","fine","fire","fit","for","frost","into","iron","near","neat","nest","net","noise","nose","not","note","often","one","rain","ran","rat","rate","rest","rose","safe","sat","sea","seat","sent","set","sit","soft","sort","star","stone","store","tar","tea","tear","ten","tie","tire","tone","tore","torn","train"]},
  {"source":"nightingale","level":"hard","words":["age","ant","ate","eat","egg","eight","gate","get","hang","hat","heal","heat","hen","hit","late","lean","leg","let","light","line","nail","neat","net","night","nine","tail","tale","tea","ten","than","the","then","thin","thing","tie"]},
  {"source":"dragonflies","level":"hard","words":["adios","age","ago","air","and","are","dear","dig","dino","dog","ear","earn","elf","end","fail","fair","fan","far","fear","field","find","fine","finger","fire","flag","flea","fold","for","frog","garden","girl","glad","glide","gold","grin","idea","iron","land","leaf","lean","learn","led","leg","lend","life","line","lion","log","long","nail","near","nod","noise","nose","oil","old","one","orange","radios","rain","ran","read","red","ride","ring","road","rods","rose","sad","safe","said","sail","sand","sang","sea","seal","send","side","sign","sing","slide","snail","soda","soil","sold","song"]},
  {"source":"grandfather","level":"hard","words":["age","and","ant","are","art","ate","date","dear","ear","earn","earth","eat","end","fan","far","fat","fear","garden","gate","get","great","hand","hang","hard","hare","hat","head","heat","hen","her","near","neat","net","ran","rat","rate","read","red","tar","tea","tear","ten","than","the","then"]},
  {"source":"grandmother","level":"hard","words":["age","ago","and","ant","are","arm","art","ate","date","dear","dog","dot","ear","earn","earth","eat","end","game","garden","gate","gem","get","goat","great","hand","hang","hard","hare","harm","hat","head","heat","hen","her","hero","home","hot","made","man","mat","mate","math","mean","meat","men","mend","met","more","moth","mother","name","near","neat","net","nod","not","note","one","orange","order","other","ran","rat","rate","read","red","road","tar","tea","team","tear","ten","than","the","them","then","toad","tone","tore","torn"]},
  {"source":"toothbrushes","level":"hard","words":["best","bet","boot","boss","both","brush","bus","bush","but","butter","her","hero","horse","hot","house","other","otter","our","out","rest","root","rose","rub","set","shoe","short","shout","shut","sort","sour","south","store","test","the","those","thus","tore","true","tub","use"]},
  {"source":"summertime","level":"hard","words":["met","must","rest","seem","set","sit","tie","time","tire","tree","true","use"]},
  {"source":"rainstorms","level":"hard","words":["air","ant","arm","art","into","iron","man","mat","mint","miss","most","not","rain","ran","rat","sat","sit","sort","star","tar","torn","train"]},
  {"source":"achievement","level":"hard","words":["act","ant","ate","came","can","cat","cave","chain","chat","chin","each","eat","even","hat","have","heat","hen","hit","ice","inch","man","mat","mate","math","mean","meat","men","met","mine","mint","name","neat","net","nice","tea","teach","team","ten","than","the","them","then","thin","tie","time"]},
  {"source":"approachable","level":"hard","words":["able","ape","apple","are","bar","bear","cab","cap","car","care","cheap","chop","clap","clear","coal","crab","crop","each","ear","echo","hare","heal","heap","help","her","hero","hole","hop","hope","lace","leap","pale","paper","peach","place","pop","rope"]},
  {"source":"astonishment","level":"hard","words":["ant","ash","ate","east","eat","hat","heat","hen","hit","home","hot","into","man","mat","mate","math","mean","meat","men","met","mine","mint","miss","mitt","most","moth","name","neat","nest","net","nine","noise","nose","not","note","one","same","sat","sea","seat","sent","set","shoe","sit","some","stone","taste","tea","team","ten","tent","test","than","that","the","them","then","thin","this","those","tie","time","toast","tone"]},
  {"source":"atmosphere","level":"hard","words":["ape","are","arm","art","ash","ate","ear","earth","east","eat","hare","harm","hat","heap","heat","her","hero","home","hop","hope","horse","hot","map","mat","mate","math","meat","met","more","most","moth","mother","other","part","past","pat","path","pet","pot","rat","rate","rest","rope","rose","same","sat","sea","seat","seem","set","shape","share","sheep","shoe","shop","short","soap","some","sort","sport","spot","star","step","stop","store","stream","tap","tape","tar","tea","team","tear","the","them","there","these","those","three","top","tore","tree"]},
  {"source":"camouflage","level":"hard","words":["age","ago","calm","came","coal","come","elf","face","flag","flea","fuel","game","gem","gum","lace","leaf","leg","log","mug"]},
  {"source":"communicate","level":"hard","words":["act","ant","ate","aunt","came","can","cat","coat","come","cot","count","cut","eat","ice","into","man","mat","mate","mean","meat","men","met","mine","mint","name","neat","net","nice","not","note","nut","ocean","once","one","out","tea","team","ten","tie","time","tone","tune"]},
  {"source":"competition","level":"hard","words":["come","cot","ice","into","men","met","mine","mint","mitt","moon","net","nice","not","note","once","one","open","pen","pet","pie","pin","pine","pit","pot","ten","tent","tie","time","tip","tone","top"]},
  {"source":"controversy","level":"hard","words":["corn","cost","cot","nest","net","nose","not","note","once","one","oven","rest","root","rose","sent","set","soon","sort","stone","store","story","ten","tone","tore","torn","toy","try","very","yes","yet"]},
  {"source":"dictionary","level":"hard","words":["act","air","and","ant","any","art","can","car","card","cart","cat","city","coat","corn","cot","day","dino","dot","dry","into","iron","nod","not","rain","ran","rat","road","tar","tiny","toad","today","torn","toy","train","try","yard","yarn"]},
  {"source":"disastrous","level":"hard","words":["adios","air","art","dot","dust","our","out","radios","rat","road","rods","sad","said","sat","sit","soda","sort","sour","star","tar","toad"]},
  {"source":"environment","level":"hard","words":["even","ever","into","iron","men","met","mine","mint","more","move","net","nine","not","note","one","oven","ten","tie","time","tire","tone","tore","torn","tree"]},
  {"source":"especially","level":"hard","words":["all","ape","call","cap","case","clap","clay","else","eye","ice","lace","lay","leap","lip","pale","pay","peace","pie","pile","place","play","please","sail","say","sea","seal","sell","sip","sleep","space","yes"]},
  {"source":"explanation","level":"hard","words":["ant","ape","ate","axe","eat","into","late","lean","leap","let","line","lion","lip","nail","nap","neat","net","next","nine","not","note","oil","one","open","paint","pale","pan","pat","pen","pet","petal","pie","pile","pin","pine","pit","plane","plant","plate","pot","tail","tale","tap","tape","tea","ten","tie","tip","tone","top"]},
  {"source":"frequently","level":"hard","words":["elf","eye","feel","feet","felt","flute","fly","free","fry","fuel","fun","fur","left","let","net","nut","run","ten","tree","true","try","tune","turn","yet"]},
  {"source":"magnificent","level":"hard","words":["act","age","ant","ate","came","can","cat","eat","face","fact","fan","fat","fine","fit","game","gate","gem","get","gift","ice","man","mat","mate","mean","meat","men","met","mine","mint","name","neat","net","nice","nine","tea","team","ten","tie","time"]},
  {"source":"meticulous","level":"hard","words":["close","come","cost","cot","cut","ice","let","lime","list","lost","melt","met","most","mouse","music","must","oil","out","set","sit","slim","smile","soil","some","tie","time","use"]},
  {"source":"microscope","level":"hard","words":["come","crop","ice","more","pie","poor","rice","rip","room","rope","rose","sip","some"]},
  {"source":"mischievous","level":"hard","words":["come","echo","home","house","ice","miss","mouse","move","music","shoe","some","use","voice"]},
  {"source":"opportunity","level":"hard","words":["into","iron","not","nut","our","out","pin","pit","poor","pop","pot","rip","root","run","tiny","tip","top","torn","toy","trip","try","turn","upon"]}
];

const WordBuilder = {
  puzzles: WORD_BUILDER_PUZZLES,
  getPuzzles(level) { return this.puzzles.filter(puzzle => puzzle.level === level); },
  availableTiles(source, input) {
    const attempt = String(input).toLowerCase();
    const used = [...attempt];
    return [...source].map(letter => {
      const index = used.indexOf(letter);
      if (index >= 0) used.splice(index, 1);
      return index < 0 && attempt.length < source.length;
    });
  },
  check(puzzle, input, found) {
    const word = String(input).trim().toLowerCase();
    if (word.length < 3 || word.length >= puzzle.source.length) return { status: 'length', word };
    const letters = [...puzzle.source];
    for (const letter of word) {
      const index = letters.indexOf(letter);
      if (index < 0) return { status: 'letters', word };
      letters.splice(index, 1);
    }
    if (found.includes(word)) return { status: 'duplicate', word };
    return { status: puzzle.words.includes(word) ? 'found' : 'unlisted', word };
  }
};
window.WordBuilder = WordBuilder;

Object.assign(App.prototype, {
  startWordBuilder(level = 'medium', index = null) {
    this.currentView = 'spelling-word-builder';
    const difficulty = ['easy', 'medium', 'hard'].includes(level) ? level : 'medium';
    const puzzles = WordBuilder.getPuzzles(difficulty);
    const startIndex = Number.isInteger(index) ? index : Math.floor(Math.random() * puzzles.length);
    this.wordBuilderGame = { difficulty, puzzles, index: ((startIndex % puzzles.length) + puzzles.length) % puzzles.length, found: [] };
    this.renderWordBuilder();
    document.getElementById('word-builder-input')?.focus();
  },
  renderWordBuilder() {
    const main = document.getElementById('app-main');
    const game = this.wordBuilderGame;
    if (!main || !game) return;
    const puzzle = game.puzzles[game.index];
    main.dataset.page = 'spelling';
    main.innerHTML = `
      <div class="play-shell play-shell--spelling max-w-3xl mx-auto px-4 py-6">
        <div class="play-hud flex items-center justify-between mb-6">
          <button type="button" data-action="spelling-home" class="play-hud__exit font-bold">← Back to Spelling &amp; Words</button>
          <span class="play-hud__title">Word Builder</span>
        </div>
        <section class="play-question-card spelling-question-card rounded-3xl p-5 sm:p-7">
          <h1 class="play-prompt font-ninja text-3xl font-bold">Word Builder</h1>
          <p class="mt-2">Difficulty: <strong>${game.difficulty[0].toUpperCase() + game.difficulty.slice(1)}</strong> · Puzzle ${game.index + 1} of ${game.puzzles.length}</p>
          <p class="mt-3">Make smaller words of at least 3 letters. Use each letter no more times than it appears in the big word.</p>
          <p class="mt-4" aria-live="polite">Big word: <strong class="text-2xl tracking-wide">${puzzle.source.toUpperCase()}</strong></p>
          <p class="mt-2 text-sm">Type a word or tap the letters. Our starter word list is not complete, so other real words may be possible.</p>
          <form id="word-builder-form" class="mt-4">
            <label for="word-builder-input" class="block font-bold">Your smaller word</label>
            <input id="word-builder-input" class="mt-2 w-full rounded-xl border border-slate-500 bg-white px-4 py-3 text-slate-950" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="${puzzle.source.length}" aria-describedby="word-builder-status">
          <div id="word-builder-tiles" class="flex flex-wrap gap-2 mt-4" role="group" aria-label="Available letters">
            ${[...puzzle.source].map((letter, i) => `<button type="button" data-word-builder-letter="${letter}" data-letter-index="${i}" class="spelling-letter-button w-11 h-11 rounded-xl border text-xl font-bold disabled:opacity-40" aria-label="Add letter ${letter.toUpperCase()}">${letter.toUpperCase()}</button>`).join('')}
          </div>
            <div class="spelling-jumble-actions">
              <button type="submit">Check word</button>
              <button type="button" id="word-builder-clear">Clear</button>
              <button type="button" id="word-builder-next">New big word</button>
            </div>
          </form>
          <p id="word-builder-status" role="status" aria-live="polite" class="mt-4"></p>
          <h2 class="font-bold mt-5">Words found: <span id="word-builder-count">0</span> / ${puzzle.words.length}</h2>
          <ul id="word-builder-found" class="flex flex-wrap gap-2 mt-2" aria-label="Words found"></ul>
          <details class="mt-5"><summary class="font-bold cursor-pointer">Show the starter word list</summary><p class="mt-2">${puzzle.words.join(', ')}</p></details>
        </section>
      </div>`;
    const input = main.querySelector('#word-builder-input');
    const status = main.querySelector('#word-builder-status');
    const tiles = [...main.querySelectorAll('[data-word-builder-letter]')];
    let tileMode = false;
    const updateTiles = () => {
      const available = WordBuilder.availableTiles(puzzle.source, input.value);
      tiles.forEach((tile, index) => { tile.disabled = !available[index]; });
    };
    const focusAvailableTile = start => {
      const available = [...tiles.slice(start), ...tiles.slice(0, start)].find(tile => !tile.disabled);
      (available || main.querySelector('#word-builder-form [type="submit"]'))?.focus({ preventScroll: true });
    };
    input.addEventListener('input', () => { tileMode = false; updateTiles(); });
    tiles.forEach((tile, index) => tile.addEventListener('click', () => {
      if (tile.disabled) return;
      tileMode = true;
      input.value += tile.dataset.wordBuilderLetter;
      updateTiles();
      focusAvailableTile(index + 1);
    }));
    main.querySelector('#word-builder-clear').addEventListener('click', () => {
      input.value = ''; updateTiles(); status.textContent = 'Letters cleared.';
      if (tileMode) focusAvailableTile(0); else input.focus();
    });
    main.querySelector('#word-builder-next').addEventListener('click', () => {
      this.startWordBuilder(game.difficulty, game.index + 1);
    });
    main.querySelector('#word-builder-form').addEventListener('submit', event => {
      event.preventDefault();
      const result = WordBuilder.check(puzzle, input.value, game.found);
      const messages = {
        length: 'Use at least 3 letters and make a word shorter than the big word.',
        letters: 'Use only the available letters, no more times than they appear.',
        duplicate: 'You already found that word. Try another.',
        unlisted: 'That word is not in our starter list. It may still be a real word.',
        found: `Found ${result.word}! Try another.`
      };
      status.textContent = messages[result.status];
      if (result.status === 'found') {
        game.found.push(result.word);
        if (game.found.length === puzzle.words.length) status.textContent = 'You found every word in this starter list!';
        const item = document.createElement('li');
        item.textContent = result.word;
        main.querySelector('#word-builder-found').appendChild(item);
        main.querySelector('#word-builder-count').textContent = String(game.found.length);
        input.value = ''; updateTiles();
      }
      if (tileMode) focusAvailableTile(0); else input.focus();
    });
  }
});
