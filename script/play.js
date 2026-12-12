import { data } from "./stationData.js"
import { Avansel } from "avansel"

/*
/Fetch random station image
*/

var stationImages = new Array();
var stationNames = new Array();
var stationLatitudes = new Array();
var stationLongitudes = new Array();

// Get street view image from a random station's coordinates.
async function getStreetViewImage() {
  var result = undefined;
  var chooseRandomStation = Math.floor(Math.random() * data.length);
  var station = data[chooseRandomStation];
  var stationLat = station.position_geographique.lat
  var stationLon = station.position_geographique.lon
  var ymin = stationLat - 0.0009;
  var ymax = stationLat + 0.0009;
  var xmin = stationLon - 0.0009;
  var xmax = stationLon + 0.0009;
  var streetViewUrl = 'https://api.panoramax.xyz/api/search?bbox=' + xmin + ',' + ymin + ',' + xmax + ',' + ymax + '&limit=5'
  try {
    const response = await fetch(streetViewUrl);
    if (!response.ok) {
      throw new Error(`Response status: ${response.status}`);
      getStreetViewImage();
    }
    result = await response.json();
    if (result.features.length != 0) {
      let imageWidth = new Number();
      let imageHeight = new Number();
      const img = new Image();
      img.src = result.features[0].assets.sd.href;
      img.onload = function() {
        imageWidth = img.naturalWidth;
        imageHeight = img.naturalHeight;
        console.log(imageWidth + "x" + imageHeight);
        if (2 * imageHeight == imageWidth) {
          // if width is double the height, pass the image
          console.log("Aspect ratio correct, station data added.");
          stationNames.push(station.nom);
          stationImages.push(result.features[0].assets.hd.href);
          stationLatitudes.push(stationLat);
          stationLongitudes.push(stationLon);
          console.log(stationImages, stationNames, stationLatitudes, stationLongitudes);
        } else {
          // if not, check other images in the location
          console.log("Incorrect aspect ratio, retrying...");
          getStreetViewImage();
        };
      };
    } else {
      console.log("Insufficient data of chosen station, retrying...");
      getStreetViewImage();
    }
  } catch (error) {
    console.error(error);
  }
}

/*
Initialize game elements
*/

var time = 60.1
var guessLat = 0;
var guessLon = 0;
let gameMap;
let markerGroup;
function startGame() {
  document.querySelector("#resultMap").style.display = "none";
  document.querySelector("#timer").style.display = "block";
  document.querySelector("#gameMap").style.display = "block";
  document.querySelector("#pano").style.display = "block";
  document.querySelector(".resultBox").style.display = "none";

  // Update Avansel viewer with first image
  time = 60.1
  
    panoViewer.sphere(stationImages[0]).start()

    // Start timer
    let timer = document.getElementById("timer");
    setInterval(decreaseCount, 100);
    function decreaseCount() {
      time = (time - 0.1).toFixed(1);
      timer.textContent = time+"s"
      if (time <= 0) {
        clearInterval();
      };
    };

    // Either initializes the map, or for a future round resets the map view.
    if (stationImages.length == 5) {
    // Add basemap layer with a railway overlay
    gameMap = L.map('gameMap').setView([46.52, 2.55], 4);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(gameMap);

    L.tileLayer('https://tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="http://www.openrailwaymap.org">OpenRailwayMap</a>'
    }).addTo(gameMap);


    // Plot points of each station's coordinates
    data.forEach(station => {
      let lat = station.position_geographique.lat;
      let lon = station.position_geographique.lon;
      L.circle([lat, lon], {
        color: 'red',
        fillColor: '#9d0909',
        fillOpacity: 0.8,
        radius: 500
      }).addTo(gameMap);
    });

    // Record player's guess for the round
    markerGroup = L.layerGroup().addTo(gameMap);
    gameMap.on('click', function(e) {
      guessLat = e.latlng.lat
      guessLon = e.latlng.lng
      console.log("Guess is at coords " + guessLat + ", " + guessLon)
      markerGroup.clearLayers();
      L.marker([guessLat, guessLon]).addTo(markerGroup);
    });

    // Updates the map when resized
    const resizeObserver = new ResizeObserver(() => {
        gameMap.invalidateSize();
    });
    const mapBox = document.getElementById("gameMap");
    resizeObserver.observe(mapBox);
  }
  else {
    gameMap.setView([46.52, 2.55], 4);

    // Record player's guess for the round
    markerGroup = L.layerGroup().addTo(gameMap);
    gameMap.on('click', function(e) {
      guessLat = e.latlng.lat
      guessLon = e.latlng.lng
      console.log("Guess is at coords " + guessLat + ", " + guessLon)
      markerGroup.clearLayers();
      L.marker([guessLat, guessLon]).addTo(markerGroup);
    });
  }
};

const score = [];
function scoreRound() {
  // Diagonal degree span between 2 random points on opposite sides of France
  const range = 7.4482595;

  // diagonal difference of latitude and longitudes of guess to actual
  var difference = Math.sqrt(((guessLat - stationLatitudes[0]) ** 2) + ((guessLon - stationLongitudes[0]) ** 2));


  // How funny is this? The grading algorithm for this french train game is GARe!
  const cosineScore = function(ga, r) {
    // Model the function 1/2 cos(difference/total) + 1/2 to output between 0 and 1
    return ((0.5 * Math.cos(ga / r * Math.PI) + 0.5) * 5000);
  }
  const linearScore = function(ga, r) {
    // Finds the inverse of (guess-actual)/range to rate accuracy from 0 to 5000
  return (1 - (ga / r))*5000;
  }
  // Avg for a diluted cosine scoring algorithm
  var avgScore = Math.round((cosineScore(difference, range) + linearScore(difference, range))/2);
  if (avgScore < 0) {
    avgScore = 0
  };
  console.log("Cosine score: " + cosineScore(difference, range));
  console.log("Linear score: " + linearScore(difference, range));
  score.push(avgScore);
}



function showAnswer() {
  // Set interval to hide all div elements on the screen
  // I NEED TO MAKE A LOT OF THIS FUNCTION REUSABLE SINCE THIS IS TOO LONG TO REPEAT LITERALLY THE SAME THING!!!
  const resultMap = L.map('resultMap').setView([46.52, 2.55], 5);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(resultMap);

  L.tileLayer('https://tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="http://www.openrailwaymap.org">OpenRailwayMap</a>'
  }).addTo(resultMap);
  document.querySelector("#resultMap").style.display = "flex";
  document.querySelector("#timer").style.display = "none";
  document.querySelector("#gameMap").style.display = "none";
  document.querySelector("#pano").style.display = "none";
  
  // Updates the map when resized; in the future def need to make this function with the other instance
  const resizeObserver = new ResizeObserver(() => {
    resultMap.invalidateSize();
  });
  const mapBox = document.getElementById("resultMap");
    resizeObserver.observe(mapBox);

  data.forEach(station => {
    let lat = station.position_geographique.lat;
    let lon = station.position_geographique.lon;
    L.circle([lat, lon], {
      color: 'red',
      fillColor: '#9d0909',
      fillOpacity: 0.8,
      radius: 500
    }).addTo(resultMap);
  });

  // Show pins for guess and answer MAKE THESE THEIR OWN IMAGES TO DIFFERENTIATE GUESS VS ACTUAL
  L.marker([stationLatitudes[0], stationLongitudes[0]]).addTo(resultMap)
    .bindPopup("Actual Location")
    .openPopup();
  L.marker([guessLat, guessLon]).addTo(resultMap);

  document.querySelector(".resultBox").style.display = "block";
  document.querySelector("#resultStation").textContent = String(stationNames[0]);
  document.querySelector("#resultText").textContent = "Guess was " + Math.round(score[0]/50) + "% accurate, for " + String(score[0]) + " points."

  // Remove the station from the cycle
  stationImages.shift();
  stationLatitudes.shift();
  stationLongitudes.shift();
  stationNames.shift()
  console.log(stationImages, stationLatitudes, stationLongitudes, stationNames)
  gameMap.removeLayer(markerGroup); //I could set everything on a map layer, delete that layer after every round, and reset the map centering. Also the timer on the second round keeps speeding through 5x the speed.
  console.log(gameMap)
  const resultsScreen = setInterval(function() {
if (stationImages.length > 0) {
    cycleRound();
  }
  }, 8000);
  
}

/*
Load and Run Game
*/

// Generate five stations for the game
for (let i=0; i<5; i++) {
  getStreetViewImage();
};

// Create the Avansel panoramic viewer
const panoViewer = new Avansel(document.querySelector("#pano"));
panoViewer.sphere("style/assets/loadingScreen.png").start()

function cycleRound() {
startGame();

// Start scoring and reset
const gameEnd = setInterval(function() {
  if (time <= 0) {
    scoreRound();
    console.log("The score: " + score[0]);
    clearInterval(gameEnd);
    showAnswer();
    time = 60.1
  }
}, 100);
}
function werjfoj() {
if (stationImages.length < 5) {
    window.setTimeout(werjfoj, 10);
  } else {
cycleRound()}}
werjfoj();
// For the repeat rounds, for some reason time passes five times too fast.
// Try to start that when a round ends, something in the for loop should break and restart the loop.
// Maybe put all of the code from the "Load game" section in a function,
// and if the length of stationSomething is greater than 0, after the round repeat it.