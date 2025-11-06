const { highlightWebcakeRows } = require("./actions/findWandTagUser.");

async function actionPage(page) {
  await highlightWebcakeRows(page);
}

module.exports = {
  actionPage,
};
