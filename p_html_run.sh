#!/bin/env bash

#Create directory if it doesn't exist
if [ ! -d "node_env" ]; then 
  mkdir node_env           
fi

#Download the tarball if it hasn't been downloaded yet
if [ ! -f "node-v24.20.0-linux-x64.tar.xz" ]; then
  curl -O https://nodejs.org/dist/v24.20.0/node-v24.20.0-linux-x64.tar.xz
fi

#Extract the tarball
tar -xf node-v24.20.0-linux-x64.tar.xz -C node_env --strip-components=1

#Clean up the downloaded archive
rm node-v24.20.0-linux-x64.tar.xz

#Correct npm commands
./node_env/bin/npm init -y
./node_env/bin/npm i puppeteer
./node_env/bin/npm install-scripts approve puppeteer

