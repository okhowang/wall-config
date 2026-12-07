import {join, relative, sep} from "path";
import {readFileSync, writeFileSync} from "fs";
import {render} from "ejs";
import {sync as rimraf} from "rimraf";
import {sync as mkdirp} from "mkdirp";
import {walkSync} from "walk";
import config from "./config";
import * as _ from "lodash";
import ejsLint = require("ejs-lint");

const dist = `${__dirname}${sep}dist`;
const src = `${__dirname}${sep}template`;

const baseData = {config, _, btoa: (v: any) => Buffer.from(v).toString('base64')};
const data = Object.assign({}, baseData, {
    nodes: render(readFileSync(join(src, "clash", "_nodes.inc")).toString(), baseData),
    rules: render(readFileSync(join(src, "clash", "_rules.inc")).toString(), baseData),
});

rimraf(dist);
walkSync(src, {
    listeners: {
        file: (base, stat, next) => {
            if (!stat.name.endsWith(".ejs")) return next();
            const dir = relative(src, base);
            mkdirp(join(dist, dir));
            const srcFile = join(base, stat.name);
            const template = readFileSync(srcFile).toString();
            const error = ejsLint(template);
            if (error) throw error;
            const destFile = join(dist, dir, stat.name.replace(/\.ejs$/, ''));
            const text = render(template, data);
            writeFileSync(destFile, text);
            console.log(`done ${srcFile}`);
            next();
        },
        errors: (base, stats, next) => {
            console.log(stats.map(stat => `error when process ${join(base, stat.name)}: ${stat.error}`).join("\n"));
            next();
        }
    }
});
