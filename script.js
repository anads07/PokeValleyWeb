document.addEventListener('DOMContentLoaded', () => {
    // --- ELEMENTOS DO DOM ---
    const modal = document.getElementById('rules-modal');
    const startButton = document.getElementById('start-button');
    const backgroundImage = document.getElementById('background-image');
    const gameContainer = document.getElementById('game-container');
    const pokemonInput = document.getElementById('pokemon-input');
    const inputArrow = document.getElementById('submit-guess');
    const guessesContainer = document.getElementById('guesses-container');
    const suggestionsBox = document.getElementById('suggestions-box');

    // --- VARIÁVEIS GLOBAIS DO JOGO ---
    let dailyPokemonData = null;
    const POKEMON_ID_LIMIT = 721; // Limite até Gen 6
    let allPokemonList = [];
    let guessedPokemons = new Set(); // Guardar palpites já feitos

    // --- FUNÇÕES DE INICIALIZAÇÃO ---
    const initGame = async () => {
        const dailyPokemonId = getDailyPokemonId();
        dailyPokemonData = await fetchAllPokemonData(dailyPokemonId);
        await fetchAllPokemonNames();
        console.log("Pokémon do Dia:", dailyPokemonData);
    };

    const getDailyPokemonId = () => {
        const startDate = new Date('2024-01-01');
        const today = new Date();
        const diffTime = Math.abs(today - startDate);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return (diffDays % POKEMON_ID_LIMIT) + 1;
    };

    // --- FUNÇÕES DE API ---
    const fetchAllPokemonNames = async () => {
        try {
            const response = await fetch(`https://pokeapi.co/api/v2/pokemon?limit=${POKEMON_ID_LIMIT}`);
            const data = await response.json();
            allPokemonList = data.results;
        } catch (error) {
            console.error("Erro ao carregar a lista de Pokémon:", error);
        }
    };

    const fetchAllPokemonData = async (pokemonIdentifier) => {
        try {
            const pokemonRes = await fetch(`https://pokeapi.co/api/v2/pokemon/${pokemonIdentifier}`);
            if (!pokemonRes.ok) throw new Error('Pokémon não encontrado');
            const pokemon = await pokemonRes.json();

            const speciesRes = await fetch(pokemon.species.url);
            const species = await speciesRes.json();

            const evolutionRes = await fetch(species.evolution_chain.url);
            const evolutionChain = await evolutionRes.json();

            return formatPokemonData(pokemon, species, evolutionChain);
        } catch (error) {
            console.error("Erro ao buscar dados do Pokémon:", error);
            return null;
        }
    };

    const formatPokemonData = (pokemon, species, evolutionChain) => {
        return {
            name: pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1),
            sprite: pokemon.sprites.front_default,
            type1: pokemon.types[0]?.type.name || 'N/A',
            type2: pokemon.types[1]?.type.name || 'N/A',
            habitat: species.habitat?.name || 'unknown',
            color: species.color.name,
            evolutionStage: getEvolutionStage(pokemon.name, evolutionChain),
            height: pokemon.height / 10,
            weight: pokemon.weight / 10,
            generation: getGenerationNumber(species.generation.name),
            isLegendaryOrMythical: species.is_legendary || species.is_mythical,
        };
    };

    // --- FUNÇÕES DE LÓGICA DO JOGO ---
    const getEvolutionStage = (pokemonName, chain) => {
        if (chain.chain.species.name === pokemonName) return 1;
        if (chain.chain.evolves_to.length > 0) {
            if (chain.chain.evolves_to[0].species.name === pokemonName) return 2;
            if (chain.chain.evolves_to[0].evolves_to.length > 0) {
                if (chain.chain.evolves_to[0].evolves_to[0].species.name === pokemonName) return 3;
            }
        }
        return 1;
    };

    const getGenerationNumber = (genName) => {
        return parseInt(genName.split('-')[1], 10);
    };

    const handleGuess = async () => {
        const guess = pokemonInput.value.trim().toLowerCase();
        if (!guess) return;

        // Bloqueia repetição de Pokémon
        if (guessedPokemons.has(guess)) {
            showCustomModal("Você já tentou esse Pokémon!");
            return;
        }

        const guessedPokemonData = await fetchAllPokemonData(guess);
        if (!guessedPokemonData) {
            showCustomModal("Pokémon não encontrado! Verifique o nome e tente novamente.");
            return;
        }

        guessedPokemons.add(guess); // Registra o palpite
        pokemonInput.value = '';

        const comparison = comparePokemon(guessedPokemonData, dailyPokemonData);
        displayGuessRow(guessedPokemonData, comparison);

        // Vitória automática
        if (Object.values(comparison).every(val => val.result === 'correct')) {
            setTimeout(() => showCustomModal(`Parabéns! Você adivinhou o ${dailyPokemonData.name}!`), 500);
            pokemonInput.disabled = true;
            inputArrow.style.cursor = 'not-allowed';
        }
    };
   
    // --- MODAL DE AVISO PEQUENO ---
    const showCustomModal = (message) => {
        // Se já existir um aviso aberto, remove antes
        const oldModal = document.getElementById('warning-modal');
        if (oldModal) oldModal.remove();
    
        const modal = document.createElement('div');
        modal.id = 'warning-modal';
        modal.classList.add('warning-modal');
    
        modal.innerHTML = `
            <p class="warning-text">${message}</p>
        `;
    
        // Insere logo abaixo do input-container
        const inputContainer = document.querySelector('.input-container');
        inputContainer.insertAdjacentElement('afterend', modal);
    
        // Remove automaticamente após 2,5 segundos
        setTimeout(() => {
            modal.remove();
        }, 2500);
    };

    const comparePokemon = (guessed, target) => {
        const results = {};

        const guessedTypes = [guessed.type1, guessed.type2].filter(t => t !== 'N/A');
        const targetTypes = [target.type1, target.type2].filter(t => t !== 'N/A');
        if (guessed.type1 === target.type1 && guessed.type2 === target.type2) {
            results.type1 = { result: 'correct' };
            results.type2 = { result: 'correct' };
        } else {
            results.type1 = { result: guessedTypes.includes(target.type1) ? 'partial' : 'incorrect' };
            results.type2 = { result: guessedTypes.includes(target.type2) ? 'partial' : 'incorrect' };
        }

        results.habitat = { result: guessed.habitat === target.habitat ? 'correct' : 'incorrect' };
        results.color = { result: guessed.color === target.color ? 'correct' : 'incorrect' };
        results.evolutionStage = { result: guessed.evolutionStage === target.evolutionStage ? 'correct' : 'incorrect' };
        results.generation = { result: guessed.generation === target.generation ? 'correct' : 'incorrect' };
        results.isLegendaryOrMythical = { result: guessed.isLegendaryOrMythical === target.isLegendaryOrMythical ? 'correct' : 'incorrect' };

        results.height = {
            result: guessed.height === target.height ? 'correct' : 'incorrect',
            arrow: guessed.height > target.height ? '↓' : '↑',
        };
        results.weight = {
            result: guessed.weight === target.weight ? 'correct' : 'incorrect',
            arrow: guessed.weight > target.weight ? '↓' : '↑',
        };

        return results;
    };

    // --- FUNÇÕES DE RENDERIZAÇÃO ---

    const displayGuessRow = (data, comparison) => {
        const row = document.createElement('div');
        row.classList.add('guess-row');
    
        row.innerHTML += `<div class="guess-cell"><img src="${data.sprite}" alt="${data.name}"><p>${data.name}</p></div>`;
        row.innerHTML += `<div class="guess-cell ${comparison.type1.result}">${data.type1}</div>`;
        row.innerHTML += `<div class="guess-cell ${comparison.type2.result}">${data.type2}</div>`;
        row.innerHTML += `<div class="guess-cell ${comparison.habitat.result}">${data.habitat}</div>`;
        row.innerHTML += `<div class="guess-cell ${comparison.color.result}">${data.color}</div>`;
        row.innerHTML += `<div class="guess-cell ${comparison.evolutionStage.result}">Estágio ${data.evolutionStage}</div>`;
        row.innerHTML += createCellWithArrow('height', data, comparison);
        row.innerHTML += createCellWithArrow('weight', data, comparison);
        row.innerHTML += `<div class="guess-cell ${comparison.generation.result}">Gen ${data.generation}</div>`;
        row.innerHTML += `<div class="guess-cell ${comparison.isLegendaryOrMythical.result}">${data.isLegendaryOrMythical ? 'Sim' : 'Não'}</div>`;
    
      
        guessesContainer.appendChild(row);
    };

    const createCellWithArrow = (prop, data, comparison) => {
        const value = prop === 'height' ? `${data[prop]}m` : `${data[prop]}kg`;
        const resultClass = comparison[prop].result;
        const arrow = resultClass === 'incorrect' ? `<span class="arrow">${comparison[prop].arrow}</span>` : '';
        return `<div class="guess-cell ${resultClass}">${value}${arrow}</div>`;
    };

    // --- AUTOCOMPLETE ---
    const handleAutocomplete = () => {
        const inputText = pokemonInput.value.toLowerCase();
        suggestionsBox.innerHTML = '';

        if (inputText.length === 0) {
            suggestionsBox.style.display = 'none';
            return;
        }

        const filteredPokemon = allPokemonList
            .filter(pokemon => pokemon.name.startsWith(inputText))
            .slice(0, 5);

        if (filteredPokemon.length > 0) {
            filteredPokemon.forEach(pokemon => {
                const suggestionDiv = createSuggestionElement(pokemon);
                suggestionsBox.appendChild(suggestionDiv);
            });
            suggestionsBox.style.display = 'block';
        } else {
            suggestionsBox.style.display = 'none';
        }
    };

    const createSuggestionElement = (pokemon) => {
        const element = document.createElement('div');
        element.classList.add('suggestion-item');

        const pokemonId = pokemon.url.split('/')[6];
        const spriteUrl = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${pokemonId}.png`;

        element.innerHTML = `
            <img src="${spriteUrl}" alt="${pokemon.name}" class="suggestion-sprite">
            <p class="suggestion-name">${pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1)}</p>
        `;

        element.addEventListener('click', () => {
            pokemonInput.value = pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1);
            suggestionsBox.style.display = 'none';
            handleGuess();
        });

        return element;
    };

    // --- EVENTOS ---
    startButton.addEventListener('click', () => {
        modal.classList.remove('active');
        backgroundImage.style.filter = 'none';
        setTimeout(() => {
            gameContainer.classList.remove('hidden');
        }, 500);
    });

    inputArrow.addEventListener('click', handleGuess);

    pokemonInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            handleGuess();
        }
    });

    pokemonInput.addEventListener('input', handleAutocomplete);

    document.addEventListener('click', (event) => {
        if (!event.target.closest('.input-container')) {
            suggestionsBox.style.display = 'none';
        }
    });

    // Inicia o jogo
    initGame();
});
