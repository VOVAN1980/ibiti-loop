// Cargo example: use the real project contract in a fresh native Soroban host.
use ibiti_loop::{Error,LoopContract,LoopContractClient};
use soroban_sdk::{Address,BytesN,Env,Vec,testutils::{Address as _,EnvTestConfig,Ledger},token::TokenClient};
use std::io::{self,Read};
const NOW:u64=1800000000;
fn main(){
    let env=Env::new_with_config(EnvTestConfig{capture_snapshot_at_drop:false});
    env.ledger().set_timestamp(NOW);
    env.mock_all_auths();
    let contract=match std::env::var("LOOP_WASM") {
        Ok(path)=>env.register(std::fs::read(path).unwrap().as_slice(),()),
        Err(_)=>env.register(LoopContract,()),
    };
    let client=LoopContractClient::new(&env,&contract);
    let asset=env.register_stellar_asset_contract_v2(Address::generate(&env)).address();
    let mut input=String::new();
    io::stdin().read_to_string(&mut input).unwrap();
    let (n,refusal)=if input.trim()=="refusal"{(3,true)}else{(30,false)};
    let firms:std::vec::Vec<_>=(0..n).map(|_|{
        let firm=Address::generate(&env);
        client.allow(&firm,&asset,&0,&(NOW+86400));
        firm
    }).collect();
    let mut ids=std::vec::Vec::new();
    let mut cycles=std::vec::Vec::new();
    let demo="i 0 1 1000 1800000000\ni 1 2 980 1800000000\ni 2 0 970 1800000000\nl 0 1 2";
    for line in (if refusal{demo}else{input.as_str()}).lines(){
        let mut words=line.split_whitespace();
        let kind=words.next().unwrap();
        let fields=words.map(|s|s.parse::<usize>().unwrap()).collect::<std::vec::Vec<_>>();
        if kind=="i"{
            let amount=fields[2] as i128;
            let due=fields[3] as u64;
            let id=client.propose(&firms[fields[1]],&firms[fields[0]],&asset,&amount,&due,&BytesN::from_array(&env,&[ids.len() as u8;32]));
            if !refusal||ids.len()!=2{client.accept(&id,&amount,&due);}
            ids.push(id);
        }else{
            assert_eq!(kind,"l");
            cycles.push(Vec::from_iter(&env,fields.iter().map(|&i|ids[i].clone())));
        }
    }
    let balances=||ids.iter().map(|id|client.invoice(id).open).collect::<std::vec::Vec<_>>();
    let prior=balances();
    env.set_auths(&[]);
    if refusal{
        let status=client.invoice(&ids[2]).status;
        let error=client.try_settle(&cycles[0]).unwrap_err().unwrap();
        assert_eq!(error,Error::WrongStatus);
        let post=balances();
        assert_eq!(prior,post);
        let hex=ids.iter().map(|id|id.to_array().iter().map(|b|format!("{:02x}",b)).collect::<String>()).collect::<std::vec::Vec<_>>();
        println!(r#"{{"mode":"native","call":"settle","ids":{:?},"thirdStatus":"{:?}","error":"{:?}","code":{},"before":{:?},"after":{:?}}}"#,hex,status,error,error as u32,prior,post);
    }else{
        let cuts=cycles.iter().map(|c|client.settle(c)).collect::<std::vec::Vec<_>>();
        let post=balances();
        for f in &firms{assert_eq!(TokenClient::new(&env,&asset).balance(f),0);}
        println!(r#"{{"mode":"native","call":"settle","before":{:?},"cuts":{:?},"after":{:?}}}"#,prior,cuts,post);
    }
}
