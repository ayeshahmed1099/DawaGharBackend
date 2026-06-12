const mongoose = require('mongoose');

mongoose.connect("mongodb://ayesha:Gogirl321*@ac-fgfwfeb-shard-00-00.qhuffli.mongodb.net:27017,ac-fgfwfeb-shard-00-01.qhuffli.mongodb.net:27017,ac-fgfwfeb-shard-00-02.qhuffli.mongodb.net:27017/?ssl=true&replicaSet=atlas-10hncm-shard-0&authSource=admin&appName=Cluster0")
  .then(() => console.log("CONNECTED"))
  .catch(err => console.log(err));