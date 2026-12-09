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

type Node = {name: string, type: string, server: string, port: string, password: string, cipher: string};
type Group = {outlet: string, label: string, pname: string, nodes: Node[]};

const nodesText = render(readFileSync(join(src, "clash", "_nodes.inc")).toString(), baseData);
const rulesText = render(readFileSync(join(src, "clash", "_rules.inc")).toString(), baseData);

// 从唯一的节点片段解析出结构化数据，供 config.yaml.ejs 按 IP + 出口分组
const allNodes: Node[] = [];
const nodeRe = /- name: (\S+)\n  type: (\S+)\n  server: (\S+)\n  port: (\d+)\n  password: (\S+)\n  cipher: (\S+)/g;
let match: RegExpExecArray | null;
while ((match = nodeRe.exec(nodesText)) !== null) {
    allNodes.push({
        name: match[1], type: match[2], server: match[3],
        port: match[4], password: match[5], cipher: match[6],
    });
}

const firstPorts: {[key: string]: number} = {
    "HK-aes": config.aesHKPortRange[0],
    "HK-chacha": config.chachaHKPortRange[0],
    "JP-aes": config.aesPortRange[0],
    "JP-chacha": config.chachaPortRange[0],
};
const algoOf = (cipher: string) => cipher.indexOf("aes") === 0 ? "aes" : "chacha";
const groupMap = new Map<string, Group>();
const canary: {[key: string]: (Node & {display: string})[]} = {HK: [], JP: []};

for (const node of allNodes) {
    let outlet = "";
    if (node.name.indexOf("hk-local-") >= 0) outlet = "HK";
    else if (/^Shadowsocks-(aes|chacha)-hk\d+-/.test(node.name)) outlet = "JP";
    else continue; // gz / jp 固定入口不属于 IP 分组

    const label = node.server.split(".")[0];
    const algo = algoOf(node.cipher);
    const key = outlet + "-" + label;
    if (!groupMap.has(key)) {
        groupMap.set(key, {
            outlet, label,
            pname: "p-" + label + "-" + outlet.toLowerCase(),
            nodes: [],
        });
    }
    if (Number(node.port) === firstPorts[outlet + "-" + algo]) {
        canary[outlet].push(Object.assign({}, node, {display: label + "-" + algo}));
    } else {
        groupMap.get(key)!.nodes.push(node);
    }
}

const groups = Array.from(groupMap.values()).sort((a, b) =>
    a.outlet.localeCompare(b.outlet) || a.label.localeCompare(b.label, undefined, {numeric: true}));

const data = Object.assign({}, baseData, {
    nodes: nodesText,
    rules: rulesText,
    layout: {groups, canary, firstPorts},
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
